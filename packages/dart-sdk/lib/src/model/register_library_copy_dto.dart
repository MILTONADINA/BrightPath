//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_library_copy_dto.g.dart';

/// RegisterLibraryCopyDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [organizationId]
/// * [titleId]
/// * [copyIdentifier] - Unique within the school; stored upper-case
/// * [condition]
/// * [shelfLocation]
@BuiltValue()
abstract class RegisterLibraryCopyDto
    implements Built<RegisterLibraryCopyDto, RegisterLibraryCopyDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'title_id')
  String get titleId;

  /// Unique within the school; stored upper-case
  @BuiltValueField(wireName: r'copy_identifier')
  String get copyIdentifier;

  @BuiltValueField(wireName: r'condition')
  RegisterLibraryCopyDtoConditionEnum? get condition;
  // enum conditionEnum {  new,  good,  fair,  poor,  damaged,  };

  @BuiltValueField(wireName: r'shelf_location')
  String? get shelfLocation;

  RegisterLibraryCopyDto._();

  factory RegisterLibraryCopyDto([
    void updates(RegisterLibraryCopyDtoBuilder b),
  ]) = _$RegisterLibraryCopyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterLibraryCopyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterLibraryCopyDto> get serializer =>
      _$RegisterLibraryCopyDtoSerializer();
}

class _$RegisterLibraryCopyDtoSerializer
    implements PrimitiveSerializer<RegisterLibraryCopyDto> {
  @override
  final Iterable<Type> types = const [
    RegisterLibraryCopyDto,
    _$RegisterLibraryCopyDto,
  ];

  @override
  final String wireName = r'RegisterLibraryCopyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterLibraryCopyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'title_id';
    yield serializers.serialize(
      object.titleId,
      specifiedType: const FullType(String),
    );
    yield r'copy_identifier';
    yield serializers.serialize(
      object.copyIdentifier,
      specifiedType: const FullType(String),
    );
    if (object.condition != null) {
      yield r'condition';
      yield serializers.serialize(
        object.condition,
        specifiedType: const FullType(RegisterLibraryCopyDtoConditionEnum),
      );
    }
    if (object.shelfLocation != null) {
      yield r'shelf_location';
      yield serializers.serialize(
        object.shelfLocation,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterLibraryCopyDto object, {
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
    required RegisterLibraryCopyDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'title_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.titleId = valueDes;
          break;
        case r'copy_identifier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.copyIdentifier = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RegisterLibraryCopyDtoConditionEnum,
                    ),
                  )
                  as RegisterLibraryCopyDtoConditionEnum;
          result.condition = valueDes;
          break;
        case r'shelf_location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.shelfLocation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterLibraryCopyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterLibraryCopyDtoBuilder();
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

class RegisterLibraryCopyDtoConditionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'new')
  static const RegisterLibraryCopyDtoConditionEnum new_ =
      _$registerLibraryCopyDtoConditionEnum_new_;
  @BuiltValueEnumConst(wireName: r'good')
  static const RegisterLibraryCopyDtoConditionEnum good =
      _$registerLibraryCopyDtoConditionEnum_good;
  @BuiltValueEnumConst(wireName: r'fair')
  static const RegisterLibraryCopyDtoConditionEnum fair =
      _$registerLibraryCopyDtoConditionEnum_fair;
  @BuiltValueEnumConst(wireName: r'poor')
  static const RegisterLibraryCopyDtoConditionEnum poor =
      _$registerLibraryCopyDtoConditionEnum_poor;
  @BuiltValueEnumConst(wireName: r'damaged')
  static const RegisterLibraryCopyDtoConditionEnum damaged =
      _$registerLibraryCopyDtoConditionEnum_damaged;

  static Serializer<RegisterLibraryCopyDtoConditionEnum> get serializer =>
      _$registerLibraryCopyDtoConditionEnumSerializer;

  const RegisterLibraryCopyDtoConditionEnum._(String name) : super(name);

  static BuiltSet<RegisterLibraryCopyDtoConditionEnum> get values =>
      _$registerLibraryCopyDtoConditionEnumValues;
  static RegisterLibraryCopyDtoConditionEnum valueOf(String name) =>
      _$registerLibraryCopyDtoConditionEnumValueOf(name);
}
