//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_request_dto.g.dart';

/// AlumniMentorshipRequestDto
///
/// Properties:
/// * [intentId]
/// * [programme]
/// * [industry]
@BuiltValue()
abstract class AlumniMentorshipRequestDto
    implements
        Built<AlumniMentorshipRequestDto, AlumniMentorshipRequestDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'programme')
  String? get programme;

  @BuiltValueField(wireName: r'industry')
  String? get industry;

  AlumniMentorshipRequestDto._();

  factory AlumniMentorshipRequestDto([
    void updates(AlumniMentorshipRequestDtoBuilder b),
  ]) = _$AlumniMentorshipRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipRequestDto> get serializer =>
      _$AlumniMentorshipRequestDtoSerializer();
}

class _$AlumniMentorshipRequestDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipRequestDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipRequestDto,
    _$AlumniMentorshipRequestDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.programme != null) {
      yield r'programme';
      yield serializers.serialize(
        object.programme,
        specifiedType: const FullType(String),
      );
    }
    if (object.industry != null) {
      yield r'industry';
      yield serializers.serialize(
        object.industry,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipRequestDto object, {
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
    required AlumniMentorshipRequestDtoBuilder result,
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
        case r'programme':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programme = valueDes;
          break;
        case r'industry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.industry = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipRequestDtoBuilder();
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
