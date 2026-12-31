//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_audience_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_page_dto.g.dart';

/// CommAudiencePageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class CommAudiencePageDto
    implements Built<CommAudiencePageDto, CommAudiencePageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CommAudiencePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommAudienceResponseDto> get items;

  CommAudiencePageDto._();

  factory CommAudiencePageDto([void updates(CommAudiencePageDtoBuilder b)]) =
      _$CommAudiencePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudiencePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudiencePageDto> get serializer =>
      _$CommAudiencePageDtoSerializer();
}

class _$CommAudiencePageDtoSerializer
    implements PrimitiveSerializer<CommAudiencePageDto> {
  @override
  final Iterable<Type> types = const [
    CommAudiencePageDto,
    _$CommAudiencePageDto
  ];

  @override
  final String wireName = r'CommAudiencePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudiencePageDto object, {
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
      specifiedType: const FullType(CommAudiencePageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CommAudienceResponseDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudiencePageDto object, {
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
    required CommAudiencePageDtoBuilder result,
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
            specifiedType: const FullType(CommAudiencePageDtoPaginationEnum),
          ) as CommAudiencePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CommAudienceResponseDto)]),
          ) as BuiltList<CommAudienceResponseDto>;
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
  CommAudiencePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudiencePageDtoBuilder();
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

class CommAudiencePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommAudiencePageDtoPaginationEnum LIVE_KEYSET =
      _$commAudiencePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommAudiencePageDtoPaginationEnum> get serializer =>
      _$commAudiencePageDtoPaginationEnumSerializer;

  const CommAudiencePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommAudiencePageDtoPaginationEnum> get values =>
      _$commAudiencePageDtoPaginationEnumValues;
  static CommAudiencePageDtoPaginationEnum valueOf(String name) =>
      _$commAudiencePageDtoPaginationEnumValueOf(name);
}
