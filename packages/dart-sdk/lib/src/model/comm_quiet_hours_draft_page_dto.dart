//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_quiet_hours_draft_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_quiet_hours_draft_page_dto.g.dart';

/// CommQuietHoursDraftPageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class CommQuietHoursDraftPageDto
    implements
        Built<CommQuietHoursDraftPageDto, CommQuietHoursDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CommQuietHoursDraftPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommQuietHoursDraftResponseDto> get items;

  CommQuietHoursDraftPageDto._();

  factory CommQuietHoursDraftPageDto(
          [void updates(CommQuietHoursDraftPageDtoBuilder b)]) =
      _$CommQuietHoursDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommQuietHoursDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommQuietHoursDraftPageDto> get serializer =>
      _$CommQuietHoursDraftPageDtoSerializer();
}

class _$CommQuietHoursDraftPageDtoSerializer
    implements PrimitiveSerializer<CommQuietHoursDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    CommQuietHoursDraftPageDto,
    _$CommQuietHoursDraftPageDto
  ];

  @override
  final String wireName = r'CommQuietHoursDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommQuietHoursDraftPageDto object, {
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
      specifiedType: const FullType(CommQuietHoursDraftPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CommQuietHoursDraftResponseDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommQuietHoursDraftPageDto object, {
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
    required CommQuietHoursDraftPageDtoBuilder result,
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
                const FullType(CommQuietHoursDraftPageDtoPaginationEnum),
          ) as CommQuietHoursDraftPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommQuietHoursDraftResponseDto)]),
          ) as BuiltList<CommQuietHoursDraftResponseDto>;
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
  CommQuietHoursDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommQuietHoursDraftPageDtoBuilder();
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

class CommQuietHoursDraftPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommQuietHoursDraftPageDtoPaginationEnum LIVE_KEYSET =
      _$commQuietHoursDraftPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommQuietHoursDraftPageDtoPaginationEnum> get serializer =>
      _$commQuietHoursDraftPageDtoPaginationEnumSerializer;

  const CommQuietHoursDraftPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommQuietHoursDraftPageDtoPaginationEnum> get values =>
      _$commQuietHoursDraftPageDtoPaginationEnumValues;
  static CommQuietHoursDraftPageDtoPaginationEnum valueOf(String name) =>
      _$commQuietHoursDraftPageDtoPaginationEnumValueOf(name);
}
