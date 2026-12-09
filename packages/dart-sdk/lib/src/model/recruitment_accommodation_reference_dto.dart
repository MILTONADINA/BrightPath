//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_accommodation_reference_dto.g.dart';

/// RecruitmentAccommodationReferenceDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [recordedAt]
@BuiltValue()
abstract class RecruitmentAccommodationReferenceDto
    implements
        Built<
          RecruitmentAccommodationReferenceDto,
          RecruitmentAccommodationReferenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  RecruitmentAccommodationReferenceDto._();

  factory RecruitmentAccommodationReferenceDto([
    void updates(RecruitmentAccommodationReferenceDtoBuilder b),
  ]) = _$RecruitmentAccommodationReferenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentAccommodationReferenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentAccommodationReferenceDto> get serializer =>
      _$RecruitmentAccommodationReferenceDtoSerializer();
}

class _$RecruitmentAccommodationReferenceDtoSerializer
    implements PrimitiveSerializer<RecruitmentAccommodationReferenceDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentAccommodationReferenceDto,
    _$RecruitmentAccommodationReferenceDto,
  ];

  @override
  final String wireName = r'RecruitmentAccommodationReferenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentAccommodationReferenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentAccommodationReferenceDto object, {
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
    required RecruitmentAccommodationReferenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentAccommodationReferenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentAccommodationReferenceDtoBuilder();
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
