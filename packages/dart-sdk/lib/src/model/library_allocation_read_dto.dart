//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_allocation_read_dto.g.dart';

/// LibraryAllocationReadDto
///
/// Properties:
/// * [id]
/// * [copyId]
/// * [licenceId]
/// * [studentId]
/// * [staffId]
/// * [status]
/// * [expiryDate]
/// * [policyVersionId]
/// * [createdAt]
@BuiltValue()
abstract class LibraryAllocationReadDto
    implements
        Built<LibraryAllocationReadDto, LibraryAllocationReadDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'copy_id')
  String? get copyId;

  @BuiltValueField(wireName: r'licence_id')
  String? get licenceId;

  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'expiry_date')
  DateTime get expiryDate;

  @BuiltValueField(wireName: r'policy_version_id')
  String? get policyVersionId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryAllocationReadDto._();

  factory LibraryAllocationReadDto([
    void updates(LibraryAllocationReadDtoBuilder b),
  ]) = _$LibraryAllocationReadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryAllocationReadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryAllocationReadDto> get serializer =>
      _$LibraryAllocationReadDtoSerializer();
}

class _$LibraryAllocationReadDtoSerializer
    implements PrimitiveSerializer<LibraryAllocationReadDto> {
  @override
  final Iterable<Type> types = const [
    LibraryAllocationReadDto,
    _$LibraryAllocationReadDto,
  ];

  @override
  final String wireName = r'LibraryAllocationReadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryAllocationReadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'copy_id';
    yield object.copyId == null
        ? null
        : serializers.serialize(
            object.copyId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'licence_id';
    yield object.licenceId == null
        ? null
        : serializers.serialize(
            object.licenceId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'student_id';
    yield object.studentId == null
        ? null
        : serializers.serialize(
            object.studentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'staff_id';
    yield object.staffId == null
        ? null
        : serializers.serialize(
            object.staffId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expiry_date';
    yield serializers.serialize(
      object.expiryDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'policy_version_id';
    yield object.policyVersionId == null
        ? null
        : serializers.serialize(
            object.policyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryAllocationReadDto object, {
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
    required LibraryAllocationReadDtoBuilder result,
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
        case r'copy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.copyId = valueDes;
          break;
        case r'licence_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.licenceId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.studentId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.staffId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'expiry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiryDate = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersionId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryAllocationReadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryAllocationReadDtoBuilder();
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
