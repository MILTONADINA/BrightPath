//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_approve_offer_dto.g.dart';

/// TenancyLifecycleApproveOfferDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class TenancyLifecycleApproveOfferDto
    implements
        Built<
          TenancyLifecycleApproveOfferDto,
          TenancyLifecycleApproveOfferDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleApproveOfferDto._();

  factory TenancyLifecycleApproveOfferDto([
    void updates(TenancyLifecycleApproveOfferDtoBuilder b),
  ]) = _$TenancyLifecycleApproveOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleApproveOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleApproveOfferDto> get serializer =>
      _$TenancyLifecycleApproveOfferDtoSerializer();
}

class _$TenancyLifecycleApproveOfferDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleApproveOfferDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleApproveOfferDto,
    _$TenancyLifecycleApproveOfferDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleApproveOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleApproveOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleApproveOfferDto object, {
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
    required TenancyLifecycleApproveOfferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleApproveOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleApproveOfferDtoBuilder();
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
