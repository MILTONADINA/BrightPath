//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assigned_student_identity_dto_profiles.g.dart';

/// AssignedStudentIdentityDtoProfiles
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class AssignedStudentIdentityDtoProfiles
    implements
        Built<
          AssignedStudentIdentityDtoProfiles,
          AssignedStudentIdentityDtoProfilesBuilder
        > {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  AssignedStudentIdentityDtoProfiles._();

  factory AssignedStudentIdentityDtoProfiles([
    void updates(AssignedStudentIdentityDtoProfilesBuilder b),
  ]) = _$AssignedStudentIdentityDtoProfiles;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignedStudentIdentityDtoProfilesBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignedStudentIdentityDtoProfiles> get serializer =>
      _$AssignedStudentIdentityDtoProfilesSerializer();
}

class _$AssignedStudentIdentityDtoProfilesSerializer
    implements PrimitiveSerializer<AssignedStudentIdentityDtoProfiles> {
  @override
  final Iterable<Type> types = const [
    AssignedStudentIdentityDtoProfiles,
    _$AssignedStudentIdentityDtoProfiles,
  ];

  @override
  final String wireName = r'AssignedStudentIdentityDtoProfiles';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignedStudentIdentityDtoProfiles object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.fullName != null) {
      yield r'full_name';
      yield serializers.serialize(
        object.fullName,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignedStudentIdentityDtoProfiles object, {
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
    required AssignedStudentIdentityDtoProfilesBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
  AssignedStudentIdentityDtoProfiles deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignedStudentIdentityDtoProfilesBuilder();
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
