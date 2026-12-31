//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_quiet_hours_policy_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_quiet_hours_policy_page_dto.g.dart';

/// CommQuietHoursPolicyPageDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class CommQuietHoursPolicyPageDto
    implements
        Built<CommQuietHoursPolicyPageDto, CommQuietHoursPolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CommQuietHoursPolicyPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CommQuietHoursPolicyResponseDto> get items;

  CommQuietHoursPolicyPageDto._();

  factory CommQuietHoursPolicyPageDto(
          [void updates(CommQuietHoursPolicyPageDtoBuilder b)]) =
      _$CommQuietHoursPolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommQuietHoursPolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommQuietHoursPolicyPageDto> get serializer =>
      _$CommQuietHoursPolicyPageDtoSerializer();
}

class _$CommQuietHoursPolicyPageDtoSerializer
    implements PrimitiveSerializer<CommQuietHoursPolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    CommQuietHoursPolicyPageDto,
    _$CommQuietHoursPolicyPageDto
  ];

  @override
  final String wireName = r'CommQuietHoursPolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommQuietHoursPolicyPageDto object, {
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
      specifiedType: const FullType(CommQuietHoursPolicyPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(CommQuietHoursPolicyResponseDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommQuietHoursPolicyPageDto object, {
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
    required CommQuietHoursPolicyPageDtoBuilder result,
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
                const FullType(CommQuietHoursPolicyPageDtoPaginationEnum),
          ) as CommQuietHoursPolicyPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CommQuietHoursPolicyResponseDto)]),
          ) as BuiltList<CommQuietHoursPolicyResponseDto>;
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
  CommQuietHoursPolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommQuietHoursPolicyPageDtoBuilder();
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

class CommQuietHoursPolicyPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CommQuietHoursPolicyPageDtoPaginationEnum LIVE_KEYSET =
      _$commQuietHoursPolicyPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CommQuietHoursPolicyPageDtoPaginationEnum> get serializer =>
      _$commQuietHoursPolicyPageDtoPaginationEnumSerializer;

  const CommQuietHoursPolicyPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CommQuietHoursPolicyPageDtoPaginationEnum> get values =>
      _$commQuietHoursPolicyPageDtoPaginationEnumValues;
  static CommQuietHoursPolicyPageDtoPaginationEnum valueOf(String name) =>
      _$commQuietHoursPolicyPageDtoPaginationEnumValueOf(name);
}
