//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_restriction_exception_dto.g.dart';

/// PrivacyRestrictionExceptionDto
///
/// Properties:
/// * [kind]
/// * [ref] - Independent authority reference for the exception
/// * [operation] - The one operation the exception admits
@BuiltValue()
abstract class PrivacyRestrictionExceptionDto
    implements
        Built<
          PrivacyRestrictionExceptionDto,
          PrivacyRestrictionExceptionDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  PrivacyRestrictionExceptionDtoKindEnum get kind;
  // enum kindEnum {  SAFETY,  LEGAL_HOLD,  RECONCILIATION,  };

  /// Independent authority reference for the exception
  @BuiltValueField(wireName: r'ref')
  String get ref;

  /// The one operation the exception admits
  @BuiltValueField(wireName: r'operation')
  String get operation;

  PrivacyRestrictionExceptionDto._();

  factory PrivacyRestrictionExceptionDto([
    void updates(PrivacyRestrictionExceptionDtoBuilder b),
  ]) = _$PrivacyRestrictionExceptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRestrictionExceptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRestrictionExceptionDto> get serializer =>
      _$PrivacyRestrictionExceptionDtoSerializer();
}

class _$PrivacyRestrictionExceptionDtoSerializer
    implements PrimitiveSerializer<PrivacyRestrictionExceptionDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRestrictionExceptionDto,
    _$PrivacyRestrictionExceptionDto,
  ];

  @override
  final String wireName = r'PrivacyRestrictionExceptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRestrictionExceptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PrivacyRestrictionExceptionDtoKindEnum),
    );
    yield r'ref';
    yield serializers.serialize(
      object.ref,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRestrictionExceptionDto object, {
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
    required PrivacyRestrictionExceptionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRestrictionExceptionDtoKindEnum,
                    ),
                  )
                  as PrivacyRestrictionExceptionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ref = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRestrictionExceptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRestrictionExceptionDtoBuilder();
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

class PrivacyRestrictionExceptionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAFETY')
  static const PrivacyRestrictionExceptionDtoKindEnum SAFETY =
      _$privacyRestrictionExceptionDtoKindEnum_SAFETY;
  @BuiltValueEnumConst(wireName: r'LEGAL_HOLD')
  static const PrivacyRestrictionExceptionDtoKindEnum LEGAL_HOLD =
      _$privacyRestrictionExceptionDtoKindEnum_LEGAL_HOLD;
  @BuiltValueEnumConst(wireName: r'RECONCILIATION')
  static const PrivacyRestrictionExceptionDtoKindEnum RECONCILIATION =
      _$privacyRestrictionExceptionDtoKindEnum_RECONCILIATION;

  static Serializer<PrivacyRestrictionExceptionDtoKindEnum> get serializer =>
      _$privacyRestrictionExceptionDtoKindEnumSerializer;

  const PrivacyRestrictionExceptionDtoKindEnum._(String name) : super(name);

  static BuiltSet<PrivacyRestrictionExceptionDtoKindEnum> get values =>
      _$privacyRestrictionExceptionDtoKindEnumValues;
  static PrivacyRestrictionExceptionDtoKindEnum valueOf(String name) =>
      _$privacyRestrictionExceptionDtoKindEnumValueOf(name);
}
