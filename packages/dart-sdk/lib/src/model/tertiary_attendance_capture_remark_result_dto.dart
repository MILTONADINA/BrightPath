//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_attendance_capture_remark_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_remark_result_dto.g.dart';

/// TertiaryAttendanceCaptureRemarkResultDto
///
/// Properties:
/// * [recordId]
/// * [visible] - False when the viewer may not read this purpose class
/// * [remark]
@BuiltValue()
abstract class TertiaryAttendanceCaptureRemarkResultDto
    implements
        Built<
          TertiaryAttendanceCaptureRemarkResultDto,
          TertiaryAttendanceCaptureRemarkResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  /// False when the viewer may not read this purpose class
  @BuiltValueField(wireName: r'visible')
  bool get visible;

  @BuiltValueField(wireName: r'remark')
  TertiaryAttendanceCaptureRemarkViewDto? get remark;

  TertiaryAttendanceCaptureRemarkResultDto._();

  factory TertiaryAttendanceCaptureRemarkResultDto([
    void updates(TertiaryAttendanceCaptureRemarkResultDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureRemarkResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureRemarkResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureRemarkResultDto> get serializer =>
      _$TertiaryAttendanceCaptureRemarkResultDtoSerializer();
}

class _$TertiaryAttendanceCaptureRemarkResultDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureRemarkResultDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureRemarkResultDto,
    _$TertiaryAttendanceCaptureRemarkResultDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureRemarkResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureRemarkResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'visible';
    yield serializers.serialize(
      object.visible,
      specifiedType: const FullType(bool),
    );
    yield r'remark';
    yield object.remark == null
        ? null
        : serializers.serialize(
            object.remark,
            specifiedType: const FullType.nullable(
              TertiaryAttendanceCaptureRemarkViewDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureRemarkResultDto object, {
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
    required TertiaryAttendanceCaptureRemarkResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordId = valueDes;
          break;
        case r'visible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.visible = valueDes;
          break;
        case r'remark':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryAttendanceCaptureRemarkViewDto,
                    ),
                  )
                  as TertiaryAttendanceCaptureRemarkViewDto?;
          if (valueDes == null) continue;
          result.remark.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceCaptureRemarkResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureRemarkResultDtoBuilder();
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
