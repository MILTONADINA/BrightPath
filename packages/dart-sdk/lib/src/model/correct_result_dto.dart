//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_result_dto.g.dart';

/// CorrectResultDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [markId] - Moderated and board-approved replacement mark
/// * [correctionReason] - Why the published result is superseded
/// * [transcriptSourceRef] - Exact transcript source reference
/// * [gpaSourceRef] - Exact GPA source reference
@BuiltValue()
abstract class CorrectResultDto
    implements Built<CorrectResultDto, CorrectResultDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Moderated and board-approved replacement mark
  @BuiltValueField(wireName: r'mark_id')
  String get markId;

  /// Why the published result is superseded
  @BuiltValueField(wireName: r'correction_reason')
  String get correctionReason;

  /// Exact transcript source reference
  @BuiltValueField(wireName: r'transcript_source_ref')
  String get transcriptSourceRef;

  /// Exact GPA source reference
  @BuiltValueField(wireName: r'gpa_source_ref')
  String get gpaSourceRef;

  CorrectResultDto._();

  factory CorrectResultDto([void updates(CorrectResultDtoBuilder b)]) =
      _$CorrectResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectResultDto> get serializer =>
      _$CorrectResultDtoSerializer();
}

class _$CorrectResultDtoSerializer
    implements PrimitiveSerializer<CorrectResultDto> {
  @override
  final Iterable<Type> types = const [CorrectResultDto, _$CorrectResultDto];

  @override
  final String wireName = r'CorrectResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'mark_id';
    yield serializers.serialize(
      object.markId,
      specifiedType: const FullType(String),
    );
    yield r'correction_reason';
    yield serializers.serialize(
      object.correctionReason,
      specifiedType: const FullType(String),
    );
    yield r'transcript_source_ref';
    yield serializers.serialize(
      object.transcriptSourceRef,
      specifiedType: const FullType(String),
    );
    yield r'gpa_source_ref';
    yield serializers.serialize(
      object.gpaSourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectResultDto object, {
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
    required CorrectResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'mark_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.markId = valueDes;
          break;
        case r'correction_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionReason = valueDes;
          break;
        case r'transcript_source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transcriptSourceRef = valueDes;
          break;
        case r'gpa_source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gpaSourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectResultDtoBuilder();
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
