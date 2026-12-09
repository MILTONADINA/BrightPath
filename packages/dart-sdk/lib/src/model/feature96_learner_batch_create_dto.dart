//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/feature96_learner_batch_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_create_dto.g.dart';

/// Feature96LearnerBatchCreateDto
///
/// Properties:
/// * [intentId] - Client intent id (OWNER-API-001)
/// * [organizationId] - Leaf school (organization) the batch targets
/// * [academicYearId] - Batch reference period; onboarding creates no membership
/// * [items]
@BuiltValue()
abstract class Feature96LearnerBatchCreateDto
    implements
        Built<
          Feature96LearnerBatchCreateDto,
          Feature96LearnerBatchCreateDtoBuilder
        > {
  /// Client intent id (OWNER-API-001)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (organization) the batch targets
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Batch reference period; onboarding creates no membership
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'items')
  BuiltList<Feature96LearnerBatchItemDto> get items;

  Feature96LearnerBatchCreateDto._();

  factory Feature96LearnerBatchCreateDto([
    void updates(Feature96LearnerBatchCreateDtoBuilder b),
  ]) = _$Feature96LearnerBatchCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchCreateDto> get serializer =>
      _$Feature96LearnerBatchCreateDtoSerializer();
}

class _$Feature96LearnerBatchCreateDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchCreateDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchCreateDto,
    _$Feature96LearnerBatchCreateDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(Feature96LearnerBatchItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchCreateDto object, {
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
    required Feature96LearnerBatchCreateDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(Feature96LearnerBatchItemDto),
                    ]),
                  )
                  as BuiltList<Feature96LearnerBatchItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchCreateDtoBuilder();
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
