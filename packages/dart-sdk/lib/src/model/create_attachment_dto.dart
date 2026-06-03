//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_attachment_dto.g.dart';

/// CreateAttachmentDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [companyName] - Company/organization name
/// * [supervisorId] - Supervisor ID
/// * [startDate] - Start date
/// * [endDate] - End date
/// * [status] - Status
/// * [notes] - Notes
@BuiltValue()
abstract class CreateAttachmentDto implements Built<CreateAttachmentDto, CreateAttachmentDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Company/organization name
  @BuiltValueField(wireName: r'company_name')
  String? get companyName;

  /// Supervisor ID
  @BuiltValueField(wireName: r'supervisor_id')
  String? get supervisorId;

  /// Start date
  @BuiltValueField(wireName: r'start_date')
  String? get startDate;

  /// End date
  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateAttachmentDto._();

  factory CreateAttachmentDto([void updates(CreateAttachmentDtoBuilder b)]) = _$CreateAttachmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAttachmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAttachmentDto> get serializer => _$CreateAttachmentDtoSerializer();
}

class _$CreateAttachmentDtoSerializer implements PrimitiveSerializer<CreateAttachmentDto> {
  @override
  final Iterable<Type> types = const [CreateAttachmentDto, _$CreateAttachmentDto];

  @override
  final String wireName = r'CreateAttachmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAttachmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.companyName != null) {
      yield r'company_name';
      yield serializers.serialize(
        object.companyName,
        specifiedType: const FullType(String),
      );
    }
    if (object.supervisorId != null) {
      yield r'supervisor_id';
      yield serializers.serialize(
        object.supervisorId,
        specifiedType: const FullType(String),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAttachmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateAttachmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'company_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.companyName = valueDes;
          break;
        case r'supervisor_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supervisorId = valueDes;
          break;
        case r'start_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.endDate = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAttachmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAttachmentDtoBuilder();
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

