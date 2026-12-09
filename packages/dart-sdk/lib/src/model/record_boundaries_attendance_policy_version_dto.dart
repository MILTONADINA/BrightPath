//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_policy_version_dto.g.dart';

/// RecordBoundariesAttendancePolicyVersionDto
///
/// Properties:
/// * [id]
/// * [versionNo]
@BuiltValue()
abstract class RecordBoundariesAttendancePolicyVersionDto
    implements
        Built<
          RecordBoundariesAttendancePolicyVersionDto,
          RecordBoundariesAttendancePolicyVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'versionNo')
  num get versionNo;

  RecordBoundariesAttendancePolicyVersionDto._();

  factory RecordBoundariesAttendancePolicyVersionDto([
    void updates(RecordBoundariesAttendancePolicyVersionDtoBuilder b),
  ]) = _$RecordBoundariesAttendancePolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesAttendancePolicyVersionDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesAttendancePolicyVersionDto>
  get serializer => _$RecordBoundariesAttendancePolicyVersionDtoSerializer();
}

class _$RecordBoundariesAttendancePolicyVersionDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesAttendancePolicyVersionDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendancePolicyVersionDto,
    _$RecordBoundariesAttendancePolicyVersionDto,
  ];

  @override
  final String wireName = r'RecordBoundariesAttendancePolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendancePolicyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'versionNo';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesAttendancePolicyVersionDto object, {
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
    required RecordBoundariesAttendancePolicyVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'versionNo':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesAttendancePolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesAttendancePolicyVersionDtoBuilder();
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
