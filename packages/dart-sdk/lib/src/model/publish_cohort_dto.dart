//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_cohort_dto.g.dart';

/// PublishCohortDto
///
/// Properties:
/// * [organizationId] - School (organization) the cohort belongs to
@BuiltValue()
abstract class PublishCohortDto
    implements Built<PublishCohortDto, PublishCohortDtoBuilder> {
  /// School (organization) the cohort belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  PublishCohortDto._();

  factory PublishCohortDto([void updates(PublishCohortDtoBuilder b)]) =
      _$PublishCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishCohortDto> get serializer =>
      _$PublishCohortDtoSerializer();
}

class _$PublishCohortDtoSerializer
    implements PrimitiveSerializer<PublishCohortDto> {
  @override
  final Iterable<Type> types = const [PublishCohortDto, _$PublishCohortDto];

  @override
  final String wireName = r'PublishCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishCohortDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishCohortDto object, {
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
    required PublishCohortDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishCohortDtoBuilder();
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
