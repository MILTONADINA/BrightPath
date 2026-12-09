//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenancy_lifecycle_activation_offer_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_activation_offers_dto.g.dart';

/// TenancyLifecycleActivationOffersDto
///
/// Properties:
/// * [items]
/// * [truncated] - True when more approved versions exist than one read returns
@BuiltValue()
abstract class TenancyLifecycleActivationOffersDto
    implements
        Built<
          TenancyLifecycleActivationOffersDto,
          TenancyLifecycleActivationOffersDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<TenancyLifecycleActivationOfferDto> get items;

  /// True when more approved versions exist than one read returns
  @BuiltValueField(wireName: r'truncated')
  bool get truncated;

  TenancyLifecycleActivationOffersDto._();

  factory TenancyLifecycleActivationOffersDto([
    void updates(TenancyLifecycleActivationOffersDtoBuilder b),
  ]) = _$TenancyLifecycleActivationOffersDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleActivationOffersDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleActivationOffersDto> get serializer =>
      _$TenancyLifecycleActivationOffersDtoSerializer();
}

class _$TenancyLifecycleActivationOffersDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleActivationOffersDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleActivationOffersDto,
    _$TenancyLifecycleActivationOffersDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleActivationOffersDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleActivationOffersDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(TenancyLifecycleActivationOfferDto),
      ]),
    );
    yield r'truncated';
    yield serializers.serialize(
      object.truncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleActivationOffersDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TenancyLifecycleActivationOffersDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TenancyLifecycleActivationOfferDto),
                    ]),
                  )
                  as BuiltList<TenancyLifecycleActivationOfferDto>;
          result.items.replace(valueDes);
          break;
        case r'truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.truncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleActivationOffersDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleActivationOffersDtoBuilder();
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
