//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_batch_list_meta_dto.dart';
import 'package:brightpath_api/src/model/learner_batch_list_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_batch_list_dto.g.dart';

/// LearnerBatchListDto
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [meta]
@BuiltValue()
abstract class LearnerBatchListDto
    implements Built<LearnerBatchListDto, LearnerBatchListDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LearnerBatchListRowDto> get data;

  @BuiltValueField(wireName: r'pagination')
  LearnerBatchListDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'meta')
  LearnerBatchListMetaDto get meta;

  LearnerBatchListDto._();

  factory LearnerBatchListDto([void updates(LearnerBatchListDtoBuilder b)]) =
      _$LearnerBatchListDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerBatchListDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerBatchListDto> get serializer =>
      _$LearnerBatchListDtoSerializer();
}

class _$LearnerBatchListDtoSerializer
    implements PrimitiveSerializer<LearnerBatchListDto> {
  @override
  final Iterable<Type> types = const [
    LearnerBatchListDto,
    _$LearnerBatchListDto
  ];

  @override
  final String wireName = r'LearnerBatchListDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerBatchListDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(LearnerBatchListRowDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LearnerBatchListDtoPaginationEnum),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LearnerBatchListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerBatchListDto object, {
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
    required LearnerBatchListDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LearnerBatchListRowDto)]),
          ) as BuiltList<LearnerBatchListRowDto>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerBatchListDtoPaginationEnum),
          ) as LearnerBatchListDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LearnerBatchListMetaDto),
          ) as LearnerBatchListMetaDto;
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
  LearnerBatchListDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerBatchListDtoBuilder();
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

class LearnerBatchListDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LearnerBatchListDtoPaginationEnum LIVE_KEYSET =
      _$learnerBatchListDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LearnerBatchListDtoPaginationEnum> get serializer =>
      _$learnerBatchListDtoPaginationEnumSerializer;

  const LearnerBatchListDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LearnerBatchListDtoPaginationEnum> get values =>
      _$learnerBatchListDtoPaginationEnumValues;
  static LearnerBatchListDtoPaginationEnum valueOf(String name) =>
      _$learnerBatchListDtoPaginationEnumValueOf(name);
}
