//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_print_receipt_dto.g.dart';

/// LmsOfflinePrintReceiptDto
///
/// Properties:
/// * [materialId]
/// * [printPolicyRef]
/// * [includesPrivateData]
/// * [format]
/// * [textAlternativeRef]
@BuiltValue()
abstract class LmsOfflinePrintReceiptDto
    implements
        Built<LmsOfflinePrintReceiptDto, LmsOfflinePrintReceiptDtoBuilder> {
  @BuiltValueField(wireName: r'material_id')
  String get materialId;

  @BuiltValueField(wireName: r'print_policy_ref')
  String get printPolicyRef;

  @BuiltValueField(wireName: r'includes_private_data')
  bool get includesPrivateData;

  @BuiltValueField(wireName: r'format')
  LmsOfflinePrintReceiptDtoFormatEnum get format;
  // enum formatEnum {  accessible_text,  };

  @BuiltValueField(wireName: r'text_alternative_ref')
  String? get textAlternativeRef;

  LmsOfflinePrintReceiptDto._();

  factory LmsOfflinePrintReceiptDto([
    void updates(LmsOfflinePrintReceiptDtoBuilder b),
  ]) = _$LmsOfflinePrintReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflinePrintReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflinePrintReceiptDto> get serializer =>
      _$LmsOfflinePrintReceiptDtoSerializer();
}

class _$LmsOfflinePrintReceiptDtoSerializer
    implements PrimitiveSerializer<LmsOfflinePrintReceiptDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflinePrintReceiptDto,
    _$LmsOfflinePrintReceiptDto,
  ];

  @override
  final String wireName = r'LmsOfflinePrintReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflinePrintReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'material_id';
    yield serializers.serialize(
      object.materialId,
      specifiedType: const FullType(String),
    );
    yield r'print_policy_ref';
    yield serializers.serialize(
      object.printPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'includes_private_data';
    yield serializers.serialize(
      object.includesPrivateData,
      specifiedType: const FullType(bool),
    );
    yield r'format';
    yield serializers.serialize(
      object.format,
      specifiedType: const FullType(LmsOfflinePrintReceiptDtoFormatEnum),
    );
    if (object.textAlternativeRef != null) {
      yield r'text_alternative_ref';
      yield serializers.serialize(
        object.textAlternativeRef,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflinePrintReceiptDto object, {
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
    required LmsOfflinePrintReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'material_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.materialId = valueDes;
          break;
        case r'print_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.printPolicyRef = valueDes;
          break;
        case r'includes_private_data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.includesPrivateData = valueDes;
          break;
        case r'format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsOfflinePrintReceiptDtoFormatEnum,
                    ),
                  )
                  as LmsOfflinePrintReceiptDtoFormatEnum;
          result.format = valueDes;
          break;
        case r'text_alternative_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.textAlternativeRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflinePrintReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflinePrintReceiptDtoBuilder();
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

class LmsOfflinePrintReceiptDtoFormatEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accessible_text')
  static const LmsOfflinePrintReceiptDtoFormatEnum accessibleText =
      _$lmsOfflinePrintReceiptDtoFormatEnum_accessibleText;

  static Serializer<LmsOfflinePrintReceiptDtoFormatEnum> get serializer =>
      _$lmsOfflinePrintReceiptDtoFormatEnumSerializer;

  const LmsOfflinePrintReceiptDtoFormatEnum._(String name) : super(name);

  static BuiltSet<LmsOfflinePrintReceiptDtoFormatEnum> get values =>
      _$lmsOfflinePrintReceiptDtoFormatEnumValues;
  static LmsOfflinePrintReceiptDtoFormatEnum valueOf(String name) =>
      _$lmsOfflinePrintReceiptDtoFormatEnumValueOf(name);
}
