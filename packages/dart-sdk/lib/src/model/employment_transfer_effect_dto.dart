//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_transfer_effect_dto.g.dart';

/// EmploymentTransferEffectDto
///
/// Properties:
/// * [employingSchoolChanged]
/// * [termsChanged]
/// * [compensationChanged]
@BuiltValue()
abstract class EmploymentTransferEffectDto
    implements
        Built<EmploymentTransferEffectDto, EmploymentTransferEffectDtoBuilder> {
  @BuiltValueField(wireName: r'employingSchoolChanged')
  bool get employingSchoolChanged;

  @BuiltValueField(wireName: r'termsChanged')
  bool get termsChanged;

  @BuiltValueField(wireName: r'compensationChanged')
  bool get compensationChanged;

  EmploymentTransferEffectDto._();

  factory EmploymentTransferEffectDto([
    void updates(EmploymentTransferEffectDtoBuilder b),
  ]) = _$EmploymentTransferEffectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentTransferEffectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentTransferEffectDto> get serializer =>
      _$EmploymentTransferEffectDtoSerializer();
}

class _$EmploymentTransferEffectDtoSerializer
    implements PrimitiveSerializer<EmploymentTransferEffectDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentTransferEffectDto,
    _$EmploymentTransferEffectDto,
  ];

  @override
  final String wireName = r'EmploymentTransferEffectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentTransferEffectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'employingSchoolChanged';
    yield serializers.serialize(
      object.employingSchoolChanged,
      specifiedType: const FullType(bool),
    );
    yield r'termsChanged';
    yield serializers.serialize(
      object.termsChanged,
      specifiedType: const FullType(bool),
    );
    yield r'compensationChanged';
    yield serializers.serialize(
      object.compensationChanged,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentTransferEffectDto object, {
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
    required EmploymentTransferEffectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'employingSchoolChanged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.employingSchoolChanged = valueDes;
          break;
        case r'termsChanged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.termsChanged = valueDes;
          break;
        case r'compensationChanged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.compensationChanged = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentTransferEffectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentTransferEffectDtoBuilder();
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
