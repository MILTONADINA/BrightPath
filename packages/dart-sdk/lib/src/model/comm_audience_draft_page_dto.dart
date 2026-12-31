//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_audience_draft_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_draft_page_dto.g.dart';

/// CommAudienceDraftPageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class CommAudienceDraftPageDto
    implements
        Built<CommAudienceDraftPageDto, CommAudienceDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CommAudienceDraftPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommAudienceDraftResponseDto> get items;

  CommAudienceDraftPageDto._();

  factory CommAudienceDraftPageDto(
          [void updates(CommAudienceDraftPageDtoBuilder b)]) =
      _$CommAudienceDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudienceDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudienceDraftPageDto> get serializer =>
      _$CommAudienceDraftPageDtoSerializer();
}

class _$CommAudienceDraftPageDtoSerializer
    implements PrimitiveSerializer<CommAudienceDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    CommAudienceDraftPageDto,
    _$CommAudienceDraftPageDto
  ];

  @override
  final String wireName = r'CommAudienceDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudienceDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CommAudienceDraftPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CommAudienceDraftResponseDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudienceDraftPageDto object, {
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
    required CommAudienceDraftPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommAudienceDraftPageDtoPaginationEnum),
          ) as CommAudienceDraftPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommAudienceDraftResponseDto)]),
          ) as BuiltList<CommAudienceDraftResponseDto>;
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
  CommAudienceDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudienceDraftPageDtoBuilder();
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

class CommAudienceDraftPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommAudienceDraftPageDtoPaginationEnum LIVE_KEYSET =
      _$commAudienceDraftPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommAudienceDraftPageDtoPaginationEnum> get serializer =>
      _$commAudienceDraftPageDtoPaginationEnumSerializer;

  const CommAudienceDraftPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommAudienceDraftPageDtoPaginationEnum> get values =>
      _$commAudienceDraftPageDtoPaginationEnumValues;
  static CommAudienceDraftPageDtoPaginationEnum valueOf(String name) =>
      _$commAudienceDraftPageDtoPaginationEnumValueOf(name);
}
