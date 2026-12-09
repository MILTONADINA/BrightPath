//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'minimized_transcript_dto.g.dart';

/// MinimizedTranscriptDto
///
/// Properties:
/// * [studentId]
/// * [issuerId]
/// * [requestedFields] - Fields the issuer asked for. Fields the approved schema does not allow are omitted and named.
@BuiltValue()
abstract class MinimizedTranscriptDto
    implements Built<MinimizedTranscriptDto, MinimizedTranscriptDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  /// Fields the issuer asked for. Fields the approved schema does not allow are omitted and named.
  @BuiltValueField(wireName: r'requested_fields')
  BuiltList<String> get requestedFields;

  MinimizedTranscriptDto._();

  factory MinimizedTranscriptDto([
    void updates(MinimizedTranscriptDtoBuilder b),
  ]) = _$MinimizedTranscriptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MinimizedTranscriptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MinimizedTranscriptDto> get serializer =>
      _$MinimizedTranscriptDtoSerializer();
}

class _$MinimizedTranscriptDtoSerializer
    implements PrimitiveSerializer<MinimizedTranscriptDto> {
  @override
  final Iterable<Type> types = const [
    MinimizedTranscriptDto,
    _$MinimizedTranscriptDto,
  ];

  @override
  final String wireName = r'MinimizedTranscriptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MinimizedTranscriptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'requested_fields';
    yield serializers.serialize(
      object.requestedFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MinimizedTranscriptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required MinimizedTranscriptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'requested_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requestedFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MinimizedTranscriptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MinimizedTranscriptDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
