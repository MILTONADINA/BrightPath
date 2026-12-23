//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/feature96_learner_batch_item_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/feature96_learner_batch_item_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_item_page_dto.g.dart';

/// Feature96LearnerBatchItemPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [data]
/// * [meta]
@BuiltValue()
abstract class Feature96LearnerBatchItemPageDto
    implements
        Built<Feature96LearnerBatchItemPageDto,
            Feature96LearnerBatchItemPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  Feature96LearnerBatchItemPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<Feature96LearnerBatchItemViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  Feature96LearnerBatchItemPageMetaDto get meta;

  Feature96LearnerBatchItemPageDto._();

  factory Feature96LearnerBatchItemPageDto(
          [void updates(Feature96LearnerBatchItemPageDtoBuilder b)]) =
      _$Feature96LearnerBatchItemPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchItemPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchItemPageDto> get serializer =>
      _$Feature96LearnerBatchItemPageDtoSerializer();
}

class _$Feature96LearnerBatchItemPageDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchItemPageDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchItemPageDto,
    _$Feature96LearnerBatchItemPageDto
  ];

  @override
  final String wireName = r'Feature96LearnerBatchItemPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchItemPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(Feature96LearnerBatchItemPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(Feature96LearnerBatchItemViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(Feature96LearnerBatchItemPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchItemPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required Feature96LearnerBatchItemPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(Feature96LearnerBatchItemPageDtoPaginationEnum),
          ) as Feature96LearnerBatchItemPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(Feature96LearnerBatchItemViewDto)]),
          ) as BuiltList<Feature96LearnerBatchItemViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Feature96LearnerBatchItemPageMetaDto),
          ) as Feature96LearnerBatchItemPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchItemPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchItemPageDtoBuilder();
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

class Feature96LearnerBatchItemPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const Feature96LearnerBatchItemPageDtoPaginationEnum LIVE_KEYSET =
      _$feature96LearnerBatchItemPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<Feature96LearnerBatchItemPageDtoPaginationEnum>
      get serializer =>
          _$feature96LearnerBatchItemPageDtoPaginationEnumSerializer;

  const Feature96LearnerBatchItemPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<Feature96LearnerBatchItemPageDtoPaginationEnum> get values =>
      _$feature96LearnerBatchItemPageDtoPaginationEnumValues;
  static Feature96LearnerBatchItemPageDtoPaginationEnum valueOf(String name) =>
      _$feature96LearnerBatchItemPageDtoPaginationEnumValueOf(name);
}
