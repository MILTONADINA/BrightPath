//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_leave_request_dto_staff_profiles.g.dart';

/// PendingLeaveRequestDtoStaffProfiles
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class PendingLeaveRequestDtoStaffProfiles
    implements
        Built<
          PendingLeaveRequestDtoStaffProfiles,
          PendingLeaveRequestDtoStaffProfilesBuilder
        > {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  PendingLeaveRequestDtoStaffProfiles._();

  factory PendingLeaveRequestDtoStaffProfiles([
    void updates(PendingLeaveRequestDtoStaffProfilesBuilder b),
  ]) = _$PendingLeaveRequestDtoStaffProfiles;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingLeaveRequestDtoStaffProfilesBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingLeaveRequestDtoStaffProfiles> get serializer =>
      _$PendingLeaveRequestDtoStaffProfilesSerializer();
}

class _$PendingLeaveRequestDtoStaffProfilesSerializer
    implements PrimitiveSerializer<PendingLeaveRequestDtoStaffProfiles> {
  @override
  final Iterable<Type> types = const [
    PendingLeaveRequestDtoStaffProfiles,
    _$PendingLeaveRequestDtoStaffProfiles,
  ];

  @override
  final String wireName = r'PendingLeaveRequestDtoStaffProfiles';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingLeaveRequestDtoStaffProfiles object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.fullName != null) {
      yield r'full_name';
      yield serializers.serialize(
        object.fullName,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingLeaveRequestDtoStaffProfiles object, {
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
    required PendingLeaveRequestDtoStaffProfilesBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PendingLeaveRequestDtoStaffProfiles deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingLeaveRequestDtoStaffProfilesBuilder();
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
