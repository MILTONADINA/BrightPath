//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_moderation_case_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_moderation_case_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_case_list_response_dto.g.dart';

/// CommModerationCaseListResponseDto
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [meta]
@BuiltValue()
abstract class CommModerationCaseListResponseDto
    implements
        Built<CommModerationCaseListResponseDto,
            CommModerationCaseListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<CommModerationCaseSummaryDto> get data;

  @BuiltValueField(wireName: r'pagination')
  CommModerationCaseListResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'meta')
  CommModerationCaseListMetaDto get meta;

  CommModerationCaseListResponseDto._();

  factory CommModerationCaseListResponseDto(
          [void updates(CommModerationCaseListResponseDtoBuilder b)]) =
      _$CommModerationCaseListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationCaseListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationCaseListResponseDto> get serializer =>
      _$CommModerationCaseListResponseDtoSerializer();
}

class _$CommModerationCaseListResponseDtoSerializer
    implements PrimitiveSerializer<CommModerationCaseListResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationCaseListResponseDto,
    _$CommModerationCaseListResponseDto
  ];

  @override
  final String wireName = r'CommModerationCaseListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationCaseListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(CommModerationCaseSummaryDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(CommModerationCaseListResponseDtoPaginationEnum),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CommModerationCaseListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationCaseListResponseDto object, {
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
    required CommModerationCaseListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommModerationCaseSummaryDto)]),
          ) as BuiltList<CommModerationCaseSummaryDto>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommModerationCaseListResponseDtoPaginationEnum),
          ) as CommModerationCaseListResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CommModerationCaseListMetaDto),
          ) as CommModerationCaseListMetaDto;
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
  CommModerationCaseListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationCaseListResponseDtoBuilder();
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

class CommModerationCaseListResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommModerationCaseListResponseDtoPaginationEnum LIVE_KEYSET =
      _$commModerationCaseListResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommModerationCaseListResponseDtoPaginationEnum>
      get serializer =>
          _$commModerationCaseListResponseDtoPaginationEnumSerializer;

  const CommModerationCaseListResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<CommModerationCaseListResponseDtoPaginationEnum> get values =>
      _$commModerationCaseListResponseDtoPaginationEnumValues;
  static CommModerationCaseListResponseDtoPaginationEnum valueOf(String name) =>
      _$commModerationCaseListResponseDtoPaginationEnumValueOf(name);
}
