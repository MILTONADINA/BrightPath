//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_schema_activation_dto.g.dart';

/// ExchangeSchemaActivationDto
///
/// Properties:
/// * [version]
/// * [status]
@BuiltValue()
abstract class ExchangeSchemaActivationDto
    implements
        Built<ExchangeSchemaActivationDto, ExchangeSchemaActivationDtoBuilder> {
  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'status')
  ExchangeSchemaActivationDtoStatusEnum get status;
  // enum statusEnum {  active,  };

  ExchangeSchemaActivationDto._();

  factory ExchangeSchemaActivationDto(
          [void updates(ExchangeSchemaActivationDtoBuilder b)]) =
      _$ExchangeSchemaActivationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeSchemaActivationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeSchemaActivationDto> get serializer =>
      _$ExchangeSchemaActivationDtoSerializer();
}

class _$ExchangeSchemaActivationDtoSerializer
    implements PrimitiveSerializer<ExchangeSchemaActivationDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeSchemaActivationDto,
    _$ExchangeSchemaActivationDto
  ];

  @override
  final String wireName = r'ExchangeSchemaActivationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeSchemaActivationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ExchangeSchemaActivationDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeSchemaActivationDto object, {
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
    required ExchangeSchemaActivationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ExchangeSchemaActivationDtoStatusEnum),
          ) as ExchangeSchemaActivationDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeSchemaActivationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeSchemaActivationDtoBuilder();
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

class ExchangeSchemaActivationDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const ExchangeSchemaActivationDtoStatusEnum active =
      _$exchangeSchemaActivationDtoStatusEnum_active;

  static Serializer<ExchangeSchemaActivationDtoStatusEnum> get serializer =>
      _$exchangeSchemaActivationDtoStatusEnumSerializer;

  const ExchangeSchemaActivationDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ExchangeSchemaActivationDtoStatusEnum> get values =>
      _$exchangeSchemaActivationDtoStatusEnumValues;
  static ExchangeSchemaActivationDtoStatusEnum valueOf(String name) =>
      _$exchangeSchemaActivationDtoStatusEnumValueOf(name);
}
