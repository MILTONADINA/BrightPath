//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dedup_student_dto.g.dart';

/// DedupStudentDto
///
/// Properties:
/// * [admissionNumber] - Admission number (natural key)
/// * [fullName] - Full name for soft duplicate detection
/// * [dateOfBirth] - Date of birth (ISO) for soft detection
/// * [externalSystemId] - External system id (no backing column — ignored)
/// * [tenantId] - Ignored — tenant resolved from JWT
@BuiltValue()
abstract class DedupStudentDto
    implements Built<DedupStudentDto, DedupStudentDtoBuilder> {
  /// Admission number (natural key)
  @BuiltValueField(wireName: r'admissionNumber')
  String get admissionNumber;

  /// Full name for soft duplicate detection
  @BuiltValueField(wireName: r'fullName')
  String? get fullName;

  /// Date of birth (ISO) for soft detection
  @BuiltValueField(wireName: r'dateOfBirth')
  String? get dateOfBirth;

  /// External system id (no backing column — ignored)
  @BuiltValueField(wireName: r'externalSystemId')
  String? get externalSystemId;

  /// Ignored — tenant resolved from JWT
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  DedupStudentDto._();

  factory DedupStudentDto([void updates(DedupStudentDtoBuilder b)]) =
      _$DedupStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DedupStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DedupStudentDto> get serializer =>
      _$DedupStudentDtoSerializer();
}

class _$DedupStudentDtoSerializer
    implements PrimitiveSerializer<DedupStudentDto> {
  @override
  final Iterable<Type> types = const [DedupStudentDto, _$DedupStudentDto];

  @override
  final String wireName = r'DedupStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DedupStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'admissionNumber';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
    if (object.fullName != null) {
      yield r'fullName';
      yield serializers.serialize(
        object.fullName,
        specifiedType: const FullType(String),
      );
    }
    if (object.dateOfBirth != null) {
      yield r'dateOfBirth';
      yield serializers.serialize(
        object.dateOfBirth,
        specifiedType: const FullType(String),
      );
    }
    if (object.externalSystemId != null) {
      yield r'externalSystemId';
      yield serializers.serialize(
        object.externalSystemId,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DedupStudentDto object, {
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
    required DedupStudentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'admissionNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        case r'fullName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fullName = valueDes;
          break;
        case r'dateOfBirth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dateOfBirth = valueDes;
          break;
        case r'externalSystemId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalSystemId = valueDes;
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DedupStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DedupStudentDtoBuilder();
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
