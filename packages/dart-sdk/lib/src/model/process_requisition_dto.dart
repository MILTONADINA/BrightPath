//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'process_requisition_dto.g.dart';

/// ProcessRequisitionDto
///
/// Properties:
/// * [status] - New requisition status
@BuiltValue()
abstract class ProcessRequisitionDto
    implements Built<ProcessRequisitionDto, ProcessRequisitionDtoBuilder> {
  /// New requisition status
  @BuiltValueField(wireName: r'status')
  ProcessRequisitionDtoStatusEnum get status;
  // enum statusEnum {  approved,  rejected,  fulfilled,  };

  ProcessRequisitionDto._();

  factory ProcessRequisitionDto([
    void updates(ProcessRequisitionDtoBuilder b),
  ]) = _$ProcessRequisitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProcessRequisitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProcessRequisitionDto> get serializer =>
      _$ProcessRequisitionDtoSerializer();
}

class _$ProcessRequisitionDtoSerializer
    implements PrimitiveSerializer<ProcessRequisitionDto> {
  @override
  final Iterable<Type> types = const [
    ProcessRequisitionDto,
    _$ProcessRequisitionDto,
  ];

  @override
  final String wireName = r'ProcessRequisitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProcessRequisitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ProcessRequisitionDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProcessRequisitionDto object, {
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
    required ProcessRequisitionDtoBuilder result,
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
                      ProcessRequisitionDtoStatusEnum,
                    ),
                  )
                  as ProcessRequisitionDtoStatusEnum;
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
  ProcessRequisitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProcessRequisitionDtoBuilder();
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

class ProcessRequisitionDtoStatusEnum extends EnumClass {
  /// New requisition status
  @BuiltValueEnumConst(wireName: r'approved')
  static const ProcessRequisitionDtoStatusEnum approved =
      _$processRequisitionDtoStatusEnum_approved;

  /// New requisition status
  @BuiltValueEnumConst(wireName: r'rejected')
  static const ProcessRequisitionDtoStatusEnum rejected =
      _$processRequisitionDtoStatusEnum_rejected;

  /// New requisition status
  @BuiltValueEnumConst(wireName: r'fulfilled')
  static const ProcessRequisitionDtoStatusEnum fulfilled =
      _$processRequisitionDtoStatusEnum_fulfilled;

  static Serializer<ProcessRequisitionDtoStatusEnum> get serializer =>
      _$processRequisitionDtoStatusEnumSerializer;

  const ProcessRequisitionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ProcessRequisitionDtoStatusEnum> get values =>
      _$processRequisitionDtoStatusEnumValues;
  static ProcessRequisitionDtoStatusEnum valueOf(String name) =>
      _$processRequisitionDtoStatusEnumValueOf(name);
}
