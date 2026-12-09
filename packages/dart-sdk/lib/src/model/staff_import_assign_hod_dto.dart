//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_import_assign_hod_dto.g.dart';

/// StaffImportAssignHodDto
///
/// Properties:
/// * [departmentName] - Department name to resolve
/// * [hodId] - HOD (profile/user) id
@BuiltValue()
abstract class StaffImportAssignHodDto
    implements Built<StaffImportAssignHodDto, StaffImportAssignHodDtoBuilder> {
  /// Department name to resolve
  @BuiltValueField(wireName: r'departmentName')
  String get departmentName;

  /// HOD (profile/user) id
  @BuiltValueField(wireName: r'hodId')
  String get hodId;

  StaffImportAssignHodDto._();

  factory StaffImportAssignHodDto([
    void updates(StaffImportAssignHodDtoBuilder b),
  ]) = _$StaffImportAssignHodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffImportAssignHodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffImportAssignHodDto> get serializer =>
      _$StaffImportAssignHodDtoSerializer();
}

class _$StaffImportAssignHodDtoSerializer
    implements PrimitiveSerializer<StaffImportAssignHodDto> {
  @override
  final Iterable<Type> types = const [
    StaffImportAssignHodDto,
    _$StaffImportAssignHodDto,
  ];

  @override
  final String wireName = r'StaffImportAssignHodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffImportAssignHodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'departmentName';
    yield serializers.serialize(
      object.departmentName,
      specifiedType: const FullType(String),
    );
    yield r'hodId';
    yield serializers.serialize(
      object.hodId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffImportAssignHodDto object, {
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
    required StaffImportAssignHodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'departmentName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentName = valueDes;
          break;
        case r'hodId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hodId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffImportAssignHodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffImportAssignHodDtoBuilder();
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
