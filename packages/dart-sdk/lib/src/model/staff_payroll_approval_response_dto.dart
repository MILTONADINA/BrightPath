//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_approval_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_approval_response_dto.g.dart';

/// StaffPayrollApprovalResponseDto
///
/// Properties:
/// * [approval]
/// * [replay]
@BuiltValue()
abstract class StaffPayrollApprovalResponseDto
    implements
        Built<
          StaffPayrollApprovalResponseDto,
          StaffPayrollApprovalResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'approval')
  StaffPayrollApprovalRecordDto get approval;

  @BuiltValueField(wireName: r'replay')
  bool get replay;

  StaffPayrollApprovalResponseDto._();

  factory StaffPayrollApprovalResponseDto([
    void updates(StaffPayrollApprovalResponseDtoBuilder b),
  ]) = _$StaffPayrollApprovalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollApprovalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollApprovalResponseDto> get serializer =>
      _$StaffPayrollApprovalResponseDtoSerializer();
}

class _$StaffPayrollApprovalResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollApprovalResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollApprovalResponseDto,
    _$StaffPayrollApprovalResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollApprovalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollApprovalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'approval';
    yield serializers.serialize(
      object.approval,
      specifiedType: const FullType(StaffPayrollApprovalRecordDto),
    );
    yield r'replay';
    yield serializers.serialize(
      object.replay,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollApprovalResponseDto object, {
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
    required StaffPayrollApprovalResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approval':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollApprovalRecordDto,
                    ),
                  )
                  as StaffPayrollApprovalRecordDto;
          result.approval.replace(valueDes);
          break;
        case r'replay':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replay = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollApprovalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollApprovalResponseDtoBuilder();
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
