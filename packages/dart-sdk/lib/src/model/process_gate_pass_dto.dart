//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'process_gate_pass_dto.g.dart';

/// ProcessGatePassDto
///
/// Properties:
/// * [status] - New status for the gate pass
/// * [securityNotes] - Optional security note
@BuiltValue()
abstract class ProcessGatePassDto
    implements Built<ProcessGatePassDto, ProcessGatePassDtoBuilder> {
  /// New status for the gate pass
  @BuiltValueField(wireName: r'status')
  ProcessGatePassDtoStatusEnum get status;
  // enum statusEnum {  approved,  rejected,  };

  /// Optional security note
  @BuiltValueField(wireName: r'security_notes')
  String? get securityNotes;

  ProcessGatePassDto._();

  factory ProcessGatePassDto([void updates(ProcessGatePassDtoBuilder b)]) =
      _$ProcessGatePassDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProcessGatePassDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProcessGatePassDto> get serializer =>
      _$ProcessGatePassDtoSerializer();
}

class _$ProcessGatePassDtoSerializer
    implements PrimitiveSerializer<ProcessGatePassDto> {
  @override
  final Iterable<Type> types = const [ProcessGatePassDto, _$ProcessGatePassDto];

  @override
  final String wireName = r'ProcessGatePassDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProcessGatePassDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ProcessGatePassDtoStatusEnum),
    );
    if (object.securityNotes != null) {
      yield r'security_notes';
      yield serializers.serialize(
        object.securityNotes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProcessGatePassDto object, {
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
    required ProcessGatePassDtoBuilder result,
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
                    specifiedType: const FullType(ProcessGatePassDtoStatusEnum),
                  )
                  as ProcessGatePassDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'security_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.securityNotes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProcessGatePassDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProcessGatePassDtoBuilder();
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

class ProcessGatePassDtoStatusEnum extends EnumClass {
  /// New status for the gate pass
  @BuiltValueEnumConst(wireName: r'approved')
  static const ProcessGatePassDtoStatusEnum approved =
      _$processGatePassDtoStatusEnum_approved;

  /// New status for the gate pass
  @BuiltValueEnumConst(wireName: r'rejected')
  static const ProcessGatePassDtoStatusEnum rejected =
      _$processGatePassDtoStatusEnum_rejected;

  static Serializer<ProcessGatePassDtoStatusEnum> get serializer =>
      _$processGatePassDtoStatusEnumSerializer;

  const ProcessGatePassDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ProcessGatePassDtoStatusEnum> get values =>
      _$processGatePassDtoStatusEnumValues;
  static ProcessGatePassDtoStatusEnum valueOf(String name) =>
      _$processGatePassDtoStatusEnumValueOf(name);
}
