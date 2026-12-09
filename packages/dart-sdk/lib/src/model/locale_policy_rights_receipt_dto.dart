//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_rights_receipt_dto.g.dart';

/// LocalePolicyRightsReceiptDto
///
/// Properties:
/// * [status]
/// * [message]
@BuiltValue()
abstract class LocalePolicyRightsReceiptDto
    implements
        Built<
          LocalePolicyRightsReceiptDto,
          LocalePolicyRightsReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  LocalePolicyRightsReceiptDtoStatusEnum get status;
  // enum statusEnum {  received,  };

  @BuiltValueField(wireName: r'message')
  String get message;

  LocalePolicyRightsReceiptDto._();

  factory LocalePolicyRightsReceiptDto([
    void updates(LocalePolicyRightsReceiptDtoBuilder b),
  ]) = _$LocalePolicyRightsReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyRightsReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyRightsReceiptDto> get serializer =>
      _$LocalePolicyRightsReceiptDtoSerializer();
}

class _$LocalePolicyRightsReceiptDtoSerializer
    implements PrimitiveSerializer<LocalePolicyRightsReceiptDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyRightsReceiptDto,
    _$LocalePolicyRightsReceiptDto,
  ];

  @override
  final String wireName = r'LocalePolicyRightsReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyRightsReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LocalePolicyRightsReceiptDtoStatusEnum),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyRightsReceiptDto object, {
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
    required LocalePolicyRightsReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LocalePolicyRightsReceiptDtoStatusEnum,
                    ),
                  )
                  as LocalePolicyRightsReceiptDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyRightsReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyRightsReceiptDtoBuilder();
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

class LocalePolicyRightsReceiptDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const LocalePolicyRightsReceiptDtoStatusEnum received =
      _$localePolicyRightsReceiptDtoStatusEnum_received;

  static Serializer<LocalePolicyRightsReceiptDtoStatusEnum> get serializer =>
      _$localePolicyRightsReceiptDtoStatusEnumSerializer;

  const LocalePolicyRightsReceiptDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyRightsReceiptDtoStatusEnum> get values =>
      _$localePolicyRightsReceiptDtoStatusEnumValues;
  static LocalePolicyRightsReceiptDtoStatusEnum valueOf(String name) =>
      _$localePolicyRightsReceiptDtoStatusEnumValueOf(name);
}
