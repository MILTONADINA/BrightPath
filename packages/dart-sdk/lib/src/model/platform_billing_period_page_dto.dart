//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/platform_billing_period_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_billing_period_page_dto.g.dart';

/// PlatformBillingPeriodPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class PlatformBillingPeriodPageDto
    implements
        Built<PlatformBillingPeriodPageDto,
            PlatformBillingPeriodPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PlatformBillingPeriodPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<PlatformBillingPeriodDto> get items;

  @BuiltValueField(wireName: r'next_after')
  DateTime? get nextAfter;

  PlatformBillingPeriodPageDto._();

  factory PlatformBillingPeriodPageDto(
          [void updates(PlatformBillingPeriodPageDtoBuilder b)]) =
      _$PlatformBillingPeriodPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformBillingPeriodPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformBillingPeriodPageDto> get serializer =>
      _$PlatformBillingPeriodPageDtoSerializer();
}

class _$PlatformBillingPeriodPageDtoSerializer
    implements PrimitiveSerializer<PlatformBillingPeriodPageDto> {
  @override
  final Iterable<Type> types = const [
    PlatformBillingPeriodPageDto,
    _$PlatformBillingPeriodPageDto
  ];

  @override
  final String wireName = r'PlatformBillingPeriodPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformBillingPeriodPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PlatformBillingPeriodPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(PlatformBillingPeriodDto)]),
    );
    yield r'next_after';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformBillingPeriodPageDto object, {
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
    required PlatformBillingPeriodPageDtoBuilder result,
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
                const FullType(PlatformBillingPeriodPageDtoPaginationEnum),
          ) as PlatformBillingPeriodPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PlatformBillingPeriodDto)]),
          ) as BuiltList<PlatformBillingPeriodDto>;
          result.items.replace(valueDes);
          break;
        case r'next_after':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformBillingPeriodPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformBillingPeriodPageDtoBuilder();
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

class PlatformBillingPeriodPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PlatformBillingPeriodPageDtoPaginationEnum LIVE_KEYSET =
      _$platformBillingPeriodPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PlatformBillingPeriodPageDtoPaginationEnum>
      get serializer => _$platformBillingPeriodPageDtoPaginationEnumSerializer;

  const PlatformBillingPeriodPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PlatformBillingPeriodPageDtoPaginationEnum> get values =>
      _$platformBillingPeriodPageDtoPaginationEnumValues;
  static PlatformBillingPeriodPageDtoPaginationEnum valueOf(String name) =>
      _$platformBillingPeriodPageDtoPaginationEnumValueOf(name);
}
