//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_source_change_diff_dto.dart';
import 'package:brightpath_api/src/model/staff_payroll_run_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_source_change_response_dto.g.dart';

/// StaffPayrollSourceChangeResponseDto
///
/// Properties:
/// * [changed]
/// * [change]
/// * [invalidatedApprovals]
/// * [supersededRunId]
/// * [run]
@BuiltValue()
abstract class StaffPayrollSourceChangeResponseDto
    implements
        Built<
          StaffPayrollSourceChangeResponseDto,
          StaffPayrollSourceChangeResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'changed')
  bool get changed;

  @BuiltValueField(wireName: r'change')
  StaffPayrollSourceChangeDiffDto get change;

  @BuiltValueField(wireName: r'invalidatedApprovals')
  num get invalidatedApprovals;

  @BuiltValueField(wireName: r'supersededRunId')
  String? get supersededRunId;

  @BuiltValueField(wireName: r'run')
  StaffPayrollRunSummaryDto? get run;

  StaffPayrollSourceChangeResponseDto._();

  factory StaffPayrollSourceChangeResponseDto([
    void updates(StaffPayrollSourceChangeResponseDtoBuilder b),
  ]) = _$StaffPayrollSourceChangeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollSourceChangeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollSourceChangeResponseDto> get serializer =>
      _$StaffPayrollSourceChangeResponseDtoSerializer();
}

class _$StaffPayrollSourceChangeResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollSourceChangeResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollSourceChangeResponseDto,
    _$StaffPayrollSourceChangeResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollSourceChangeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollSourceChangeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'changed';
    yield serializers.serialize(
      object.changed,
      specifiedType: const FullType(bool),
    );
    yield r'change';
    yield serializers.serialize(
      object.change,
      specifiedType: const FullType(StaffPayrollSourceChangeDiffDto),
    );
    yield r'invalidatedApprovals';
    yield serializers.serialize(
      object.invalidatedApprovals,
      specifiedType: const FullType(num),
    );
    yield r'supersededRunId';
    yield object.supersededRunId == null
        ? null
        : serializers.serialize(
            object.supersededRunId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'run';
    yield object.run == null
        ? null
        : serializers.serialize(
            object.run,
            specifiedType: const FullType.nullable(StaffPayrollRunSummaryDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollSourceChangeResponseDto object, {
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
    required StaffPayrollSourceChangeResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'changed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.changed = valueDes;
          break;
        case r'change':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollSourceChangeDiffDto,
                    ),
                  )
                  as StaffPayrollSourceChangeDiffDto;
          result.change.replace(valueDes);
          break;
        case r'invalidatedApprovals':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.invalidatedApprovals = valueDes;
          break;
        case r'supersededRunId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededRunId = valueDes;
          break;
        case r'run':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffPayrollRunSummaryDto,
                    ),
                  )
                  as StaffPayrollRunSummaryDto?;
          if (valueDes == null) continue;
          result.run.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollSourceChangeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollSourceChangeResponseDtoBuilder();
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
