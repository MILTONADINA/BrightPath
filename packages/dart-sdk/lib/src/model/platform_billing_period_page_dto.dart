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
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class PlatformBillingPeriodPageDto
    implements
        Built<PlatformBillingPeriodPageDto,
            PlatformBillingPeriodPageDtoBuilder> {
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
