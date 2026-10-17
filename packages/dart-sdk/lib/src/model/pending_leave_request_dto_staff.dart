//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/pending_leave_request_dto_staff_profiles.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_leave_request_dto_staff.g.dart';

/// PendingLeaveRequestDtoStaff
///
/// Properties:
/// * [profiles]
@BuiltValue()
abstract class PendingLeaveRequestDtoStaff
    implements
        Built<PendingLeaveRequestDtoStaff, PendingLeaveRequestDtoStaffBuilder> {
  @BuiltValueField(wireName: r'profiles')
  PendingLeaveRequestDtoStaffProfiles? get profiles;

  PendingLeaveRequestDtoStaff._();

  factory PendingLeaveRequestDtoStaff([
    void updates(PendingLeaveRequestDtoStaffBuilder b),
  ]) = _$PendingLeaveRequestDtoStaff;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingLeaveRequestDtoStaffBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingLeaveRequestDtoStaff> get serializer =>
      _$PendingLeaveRequestDtoStaffSerializer();
}

class _$PendingLeaveRequestDtoStaffSerializer
    implements PrimitiveSerializer<PendingLeaveRequestDtoStaff> {
  @override
  final Iterable<Type> types = const [
    PendingLeaveRequestDtoStaff,
    _$PendingLeaveRequestDtoStaff,
  ];

  @override
  final String wireName = r'PendingLeaveRequestDtoStaff';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingLeaveRequestDtoStaff object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.profiles != null) {
      yield r'profiles';
      yield serializers.serialize(
        object.profiles,
        specifiedType: const FullType.nullable(
          PendingLeaveRequestDtoStaffProfiles,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingLeaveRequestDtoStaff object, {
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
    required PendingLeaveRequestDtoStaffBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
              PendingLeaveRequestDtoStaffProfiles,
            ),
          ) as PendingLeaveRequestDtoStaffProfiles?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PendingLeaveRequestDtoStaff deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingLeaveRequestDtoStaffBuilder();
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
