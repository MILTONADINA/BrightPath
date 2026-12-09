//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_export_disclosure_dto.g.dart';

/// RecordBoundariesAttendanceExportDisclosureDto
///
/// Properties:
/// * [recallClaimed] - Always false: retrieval never claims that bytes already disclosed can be recalled
@BuiltValue()
abstract class RecordBoundariesAttendanceExportDisclosureDto
    implements
        Built<
          RecordBoundariesAttendanceExportDisclosureDto,
          RecordBoundariesAttendanceExportDisclosureDtoBuilder
        > {
  /// Always false: retrieval never claims that bytes already disclosed can be recalled
  @BuiltValueField(wireName: r'recall_claimed')
  bool get recallClaimed;

  RecordBoundariesAttendanceExportDisclosureDto._();

  factory RecordBoundariesAttendanceExportDisclosureDto([
    void updates(RecordBoundariesAttendanceExportDisclosureDtoBuilder b),
  ]) = _$RecordBoundariesAttendanceExportDisclosureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesAttendanceExportDisclosureDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesAttendanceExportDisclosureDto>
  get serializer => _$RecordBoundariesAttendanceExportDisclosureDtoSerializer();
}

class _$RecordBoundariesAttendanceExportDisclosureDtoSerializer
    implements
        PrimitiveSerializer<RecordBoundariesAttendanceExportDisclosureDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendanceExportDisclosureDto,
    _$RecordBoundariesAttendanceExportDisclosureDto,
  ];

  @override
  final String wireName = r'RecordBoundariesAttendanceExportDisclosureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendanceExportDisclosureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recall_claimed';
    yield serializers.serialize(
      object.recallClaimed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesAttendanceExportDisclosureDto object, {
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
    required RecordBoundariesAttendanceExportDisclosureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recall_claimed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.recallClaimed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesAttendanceExportDisclosureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesAttendanceExportDisclosureDtoBuilder();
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
