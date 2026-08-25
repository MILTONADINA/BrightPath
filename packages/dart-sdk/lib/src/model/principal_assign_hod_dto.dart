//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_assign_hod_dto.g.dart';

/// PrincipalAssignHodDto
///
/// Properties:
/// * [departmentId] - Department to assign the HOD to.
/// * [hodId] - User to make Head of Department.
/// * [reason] - Reason for the assignment (audit only).
@BuiltValue()
abstract class PrincipalAssignHodDto
    implements Built<PrincipalAssignHodDto, PrincipalAssignHodDtoBuilder> {
  /// Department to assign the HOD to.
  @BuiltValueField(wireName: r'department_id')
  String get departmentId;

  /// User to make Head of Department.
  @BuiltValueField(wireName: r'hod_id')
  String get hodId;

  /// Reason for the assignment (audit only).
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  PrincipalAssignHodDto._();

  factory PrincipalAssignHodDto([
    void updates(PrincipalAssignHodDtoBuilder b),
  ]) = _$PrincipalAssignHodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalAssignHodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalAssignHodDto> get serializer =>
      _$PrincipalAssignHodDtoSerializer();
}

class _$PrincipalAssignHodDtoSerializer
    implements PrimitiveSerializer<PrincipalAssignHodDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalAssignHodDto,
    _$PrincipalAssignHodDto,
  ];

  @override
  final String wireName = r'PrincipalAssignHodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalAssignHodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'department_id';
    yield serializers.serialize(
      object.departmentId,
      specifiedType: const FullType(String),
    );
    yield r'hod_id';
    yield serializers.serialize(
      object.hodId,
      specifiedType: const FullType(String),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalAssignHodDto object, {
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
    required PrincipalAssignHodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'department_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentId = valueDes;
          break;
        case r'hod_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hodId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalAssignHodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalAssignHodDtoBuilder();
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
