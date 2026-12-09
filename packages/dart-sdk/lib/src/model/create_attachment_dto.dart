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
/// * [enrollmentId] - TVET program enrollment ID (derived from the student if omitted)
/// * [companyName] - Company/organization name
/// * [companyAddress] - Company address
/// * [supervisorName] - Supervisor name
/// * [supervisorPhone] - Supervisor phone
/// * [supervisorEmail] - Supervisor email
/// * [startDate] - Start date (ISO)
/// * [endDate] - End date (ISO)
/// * [status] - Status
/// * [sitePartnerId] - Industry site (industry partner) hosting the placement
@BuiltValue()
abstract class CreateAttachmentDto
    implements Built<CreateAttachmentDto, CreateAttachmentDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// TVET program enrollment ID (derived from the student if omitted)
  @BuiltValueField(wireName: r'enrollment_id')
  String? get enrollmentId;

  /// Company/organization name
  @BuiltValueField(wireName: r'company_name')
  String get companyName;

  /// Company address
  @BuiltValueField(wireName: r'company_address')
  String? get companyAddress;

  /// Supervisor name
  @BuiltValueField(wireName: r'supervisor_name')
  String? get supervisorName;

  /// Supervisor phone
  @BuiltValueField(wireName: r'supervisor_phone')
  String? get supervisorPhone;

  /// Supervisor email
  @BuiltValueField(wireName: r'supervisor_email')
  String? get supervisorEmail;

  /// Start date (ISO)
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date (ISO)
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Industry site (industry partner) hosting the placement
  @BuiltValueField(wireName: r'site_partner_id')
  String? get sitePartnerId;

  CreateAttachmentDto._();

  factory CreateAttachmentDto([void updates(CreateAttachmentDtoBuilder b)]) =
      _$CreateAttachmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAttachmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAttachmentDto> get serializer =>
      _$CreateAttachmentDtoSerializer();
}

class _$CreateAttachmentDtoSerializer
    implements PrimitiveSerializer<CreateAttachmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateAttachmentDto,
    _$CreateAttachmentDto,
  ];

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
    if (object.enrollmentId != null) {
      yield r'enrollment_id';
      yield serializers.serialize(
        object.enrollmentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'company_name';
    yield serializers.serialize(
      object.companyName,
      specifiedType: const FullType(String),
    );
    if (object.companyAddress != null) {
      yield r'company_address';
      yield serializers.serialize(
        object.companyAddress,
        specifiedType: const FullType(String),
      );
    }
    if (object.supervisorName != null) {
      yield r'supervisor_name';
      yield serializers.serialize(
        object.supervisorName,
        specifiedType: const FullType(String),
      );
    }
    if (object.supervisorPhone != null) {
      yield r'supervisor_phone';
      yield serializers.serialize(
        object.supervisorPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.supervisorEmail != null) {
      yield r'supervisor_email';
      yield serializers.serialize(
        object.supervisorEmail,
        specifiedType: const FullType(String),
      );
    }
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.sitePartnerId != null) {
      yield r'site_partner_id';
      yield serializers.serialize(
        object.sitePartnerId,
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
    required CreateAttachmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'enrollment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enrollmentId = valueDes;
          break;
        case r'company_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.companyName = valueDes;
          break;
        case r'company_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.companyAddress = valueDes;
          break;
        case r'supervisor_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorName = valueDes;
          break;
        case r'supervisor_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorPhone = valueDes;
          break;
        case r'supervisor_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorEmail = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'site_partner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sitePartnerId = valueDes;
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
