//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_subscription_addon_dto.g.dart';

/// CreateSubscriptionAddonDto
///
/// Properties:
/// * [name] - Add-on name
/// * [description] - Add-on description
/// * [addonType] - Unit/type label
/// * [price] - Exact decimal monthly price
@BuiltValue()
abstract class CreateSubscriptionAddonDto
    implements
        Built<CreateSubscriptionAddonDto, CreateSubscriptionAddonDtoBuilder> {
  /// Add-on name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Add-on description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Unit/type label
  @BuiltValueField(wireName: r'addon_type')
  String? get addonType;

  /// Exact decimal monthly price
  @BuiltValueField(wireName: r'price')
  String get price;

  CreateSubscriptionAddonDto._();

  factory CreateSubscriptionAddonDto([
    void updates(CreateSubscriptionAddonDtoBuilder b),
  ]) = _$CreateSubscriptionAddonDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSubscriptionAddonDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSubscriptionAddonDto> get serializer =>
      _$CreateSubscriptionAddonDtoSerializer();
}

class _$CreateSubscriptionAddonDtoSerializer
    implements PrimitiveSerializer<CreateSubscriptionAddonDto> {
  @override
  final Iterable<Type> types = const [
    CreateSubscriptionAddonDto,
    _$CreateSubscriptionAddonDto,
  ];

  @override
  final String wireName = r'CreateSubscriptionAddonDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSubscriptionAddonDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.addonType != null) {
      yield r'addon_type';
      yield serializers.serialize(
        object.addonType,
        specifiedType: const FullType(String),
      );
    }
    yield r'price';
    yield serializers.serialize(
      object.price,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSubscriptionAddonDto object, {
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
    required CreateSubscriptionAddonDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'addon_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.addonType = valueDes;
          break;
        case r'price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.price = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSubscriptionAddonDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSubscriptionAddonDtoBuilder();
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
