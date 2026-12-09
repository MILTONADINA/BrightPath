//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_correction_propagation_dto.g.dart';

/// PrivacyCorrectionPropagationDto
///
/// Properties:
/// * [target] - Provider, cache or copy name
/// * [state]
@BuiltValue()
abstract class PrivacyCorrectionPropagationDto
    implements
        Built<
          PrivacyCorrectionPropagationDto,
          PrivacyCorrectionPropagationDtoBuilder
        > {
  /// Provider, cache or copy name
  @BuiltValueField(wireName: r'target')
  String get target;

  @BuiltValueField(wireName: r'state')
  PrivacyCorrectionPropagationDtoStateEnum get state;
  // enum stateEnum {  PENDING,  DONE,  FAILED,  };

  PrivacyCorrectionPropagationDto._();

  factory PrivacyCorrectionPropagationDto([
    void updates(PrivacyCorrectionPropagationDtoBuilder b),
  ]) = _$PrivacyCorrectionPropagationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyCorrectionPropagationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyCorrectionPropagationDto> get serializer =>
      _$PrivacyCorrectionPropagationDtoSerializer();
}

class _$PrivacyCorrectionPropagationDtoSerializer
    implements PrimitiveSerializer<PrivacyCorrectionPropagationDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyCorrectionPropagationDto,
    _$PrivacyCorrectionPropagationDto,
  ];

  @override
  final String wireName = r'PrivacyCorrectionPropagationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyCorrectionPropagationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'target';
    yield serializers.serialize(
      object.target,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PrivacyCorrectionPropagationDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyCorrectionPropagationDto object, {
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
    required PrivacyCorrectionPropagationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'target':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.target = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyCorrectionPropagationDtoStateEnum,
                    ),
                  )
                  as PrivacyCorrectionPropagationDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyCorrectionPropagationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyCorrectionPropagationDtoBuilder();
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

class PrivacyCorrectionPropagationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const PrivacyCorrectionPropagationDtoStateEnum PENDING =
      _$privacyCorrectionPropagationDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'DONE')
  static const PrivacyCorrectionPropagationDtoStateEnum DONE =
      _$privacyCorrectionPropagationDtoStateEnum_DONE;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const PrivacyCorrectionPropagationDtoStateEnum FAILED =
      _$privacyCorrectionPropagationDtoStateEnum_FAILED;

  static Serializer<PrivacyCorrectionPropagationDtoStateEnum> get serializer =>
      _$privacyCorrectionPropagationDtoStateEnumSerializer;

  const PrivacyCorrectionPropagationDtoStateEnum._(String name) : super(name);

  static BuiltSet<PrivacyCorrectionPropagationDtoStateEnum> get values =>
      _$privacyCorrectionPropagationDtoStateEnumValues;
  static PrivacyCorrectionPropagationDtoStateEnum valueOf(String name) =>
      _$privacyCorrectionPropagationDtoStateEnumValueOf(name);
}
