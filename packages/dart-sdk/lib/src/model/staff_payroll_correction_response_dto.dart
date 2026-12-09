//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_correction_version_dto.dart';
import 'package:brightpath_api/src/model/staff_payroll_headroom_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_correction_response_dto.g.dart';

/// StaffPayrollCorrectionResponseDto
///
/// Properties:
/// * [version]
/// * [replay]
/// * [headroom]
@BuiltValue()
abstract class StaffPayrollCorrectionResponseDto
    implements
        Built<
          StaffPayrollCorrectionResponseDto,
          StaffPayrollCorrectionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'version')
  StaffPayrollCorrectionVersionDto get version;

  @BuiltValueField(wireName: r'replay')
  bool get replay;

  @BuiltValueField(wireName: r'headroom')
  StaffPayrollHeadroomDto get headroom;

  StaffPayrollCorrectionResponseDto._();

  factory StaffPayrollCorrectionResponseDto([
    void updates(StaffPayrollCorrectionResponseDtoBuilder b),
  ]) = _$StaffPayrollCorrectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollCorrectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollCorrectionResponseDto> get serializer =>
      _$StaffPayrollCorrectionResponseDtoSerializer();
}

class _$StaffPayrollCorrectionResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollCorrectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollCorrectionResponseDto,
    _$StaffPayrollCorrectionResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollCorrectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollCorrectionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(StaffPayrollCorrectionVersionDto),
    );
    yield r'replay';
    yield serializers.serialize(
      object.replay,
      specifiedType: const FullType(bool),
    );
    yield r'headroom';
    yield serializers.serialize(
      object.headroom,
      specifiedType: const FullType(StaffPayrollHeadroomDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollCorrectionResponseDto object, {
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
    required StaffPayrollCorrectionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollCorrectionVersionDto,
                    ),
                  )
                  as StaffPayrollCorrectionVersionDto;
          result.version.replace(valueDes);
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
        case r'headroom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StaffPayrollHeadroomDto),
                  )
                  as StaffPayrollHeadroomDto;
          result.headroom.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollCorrectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollCorrectionResponseDtoBuilder();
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
