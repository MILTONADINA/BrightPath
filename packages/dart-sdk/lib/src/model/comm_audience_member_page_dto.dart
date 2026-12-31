//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_audience_member_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_member_page_dto.g.dart';

/// CommAudienceMemberPageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class CommAudienceMemberPageDto
    implements
        Built<CommAudienceMemberPageDto, CommAudienceMemberPageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CommAudienceMemberPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommAudienceMemberResponseDto> get items;

  CommAudienceMemberPageDto._();

  factory CommAudienceMemberPageDto(
          [void updates(CommAudienceMemberPageDtoBuilder b)]) =
      _$CommAudienceMemberPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudienceMemberPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudienceMemberPageDto> get serializer =>
      _$CommAudienceMemberPageDtoSerializer();
}

class _$CommAudienceMemberPageDtoSerializer
    implements PrimitiveSerializer<CommAudienceMemberPageDto> {
  @override
  final Iterable<Type> types = const [
    CommAudienceMemberPageDto,
    _$CommAudienceMemberPageDto
  ];

  @override
  final String wireName = r'CommAudienceMemberPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudienceMemberPageDto object, {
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
      specifiedType: const FullType(CommAudienceMemberPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CommAudienceMemberResponseDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudienceMemberPageDto object, {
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
    required CommAudienceMemberPageDtoBuilder result,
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
                const FullType(CommAudienceMemberPageDtoPaginationEnum),
          ) as CommAudienceMemberPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommAudienceMemberResponseDto)]),
          ) as BuiltList<CommAudienceMemberResponseDto>;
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
  CommAudienceMemberPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudienceMemberPageDtoBuilder();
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

class CommAudienceMemberPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommAudienceMemberPageDtoPaginationEnum LIVE_KEYSET =
      _$commAudienceMemberPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommAudienceMemberPageDtoPaginationEnum> get serializer =>
      _$commAudienceMemberPageDtoPaginationEnumSerializer;

  const CommAudienceMemberPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommAudienceMemberPageDtoPaginationEnum> get values =>
      _$commAudienceMemberPageDtoPaginationEnumValues;
  static CommAudienceMemberPageDtoPaginationEnum valueOf(String name) =>
      _$commAudienceMemberPageDtoPaginationEnumValueOf(name);
}
