//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_legacy_visitor_log_dto.g.dart';

/// SecurityOpsLegacyVisitorLogDto
///
/// Properties:
/// * [id]
/// * [visitorName] - Visitor name
/// * [purpose] - Purpose of the visit
/// * [visiting] - Person or office visited
/// * [checkInTime]
/// * [checkOutTime]
/// * [status] - Legacy status
/// * [createdAt]
/// * [cleared] - Always false: an entry records a staff procedure, never a clearance (FR-014)
/// * [idType] - Present only when the entry procedure names id_document_number
/// * [idNumber] - Present only when the entry procedure names id_document_number
/// * [visitorPhone] - Present only when the entry procedure names phone
/// * [visitorEmail] - Present only when the entry procedure names email
@BuiltValue()
abstract class SecurityOpsLegacyVisitorLogDto
    implements
        Built<
          SecurityOpsLegacyVisitorLogDto,
          SecurityOpsLegacyVisitorLogDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Visitor name
  @BuiltValueField(wireName: r'visitor_name')
  String get visitorName;

  /// Purpose of the visit
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Person or office visited
  @BuiltValueField(wireName: r'visiting')
  String? get visiting;

  @BuiltValueField(wireName: r'check_in_time')
  DateTime get checkInTime;

  @BuiltValueField(wireName: r'check_out_time')
  DateTime? get checkOutTime;

  /// Legacy status
  @BuiltValueField(wireName: r'status')
  SecurityOpsLegacyVisitorLogDtoStatusEnum get status;
  // enum statusEnum {  checked_in,  checked_out,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Always false: an entry records a staff procedure, never a clearance (FR-014)
  @BuiltValueField(wireName: r'cleared')
  bool get cleared;

  /// Present only when the entry procedure names id_document_number
  @BuiltValueField(wireName: r'id_type')
  String? get idType;

  /// Present only when the entry procedure names id_document_number
  @BuiltValueField(wireName: r'id_number')
  String? get idNumber;

  /// Present only when the entry procedure names phone
  @BuiltValueField(wireName: r'visitor_phone')
  String? get visitorPhone;

  /// Present only when the entry procedure names email
  @BuiltValueField(wireName: r'visitor_email')
  String? get visitorEmail;

  SecurityOpsLegacyVisitorLogDto._();

  factory SecurityOpsLegacyVisitorLogDto([
    void updates(SecurityOpsLegacyVisitorLogDtoBuilder b),
  ]) = _$SecurityOpsLegacyVisitorLogDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsLegacyVisitorLogDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsLegacyVisitorLogDto> get serializer =>
      _$SecurityOpsLegacyVisitorLogDtoSerializer();
}

class _$SecurityOpsLegacyVisitorLogDtoSerializer
    implements PrimitiveSerializer<SecurityOpsLegacyVisitorLogDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsLegacyVisitorLogDto,
    _$SecurityOpsLegacyVisitorLogDto,
  ];

  @override
  final String wireName = r'SecurityOpsLegacyVisitorLogDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsLegacyVisitorLogDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'visitor_name';
    yield serializers.serialize(
      object.visitorName,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'visiting';
    yield object.visiting == null
        ? null
        : serializers.serialize(
            object.visiting,
            specifiedType: const FullType.nullable(String),
          );
    yield r'check_in_time';
    yield serializers.serialize(
      object.checkInTime,
      specifiedType: const FullType(DateTime),
    );
    yield r'check_out_time';
    yield object.checkOutTime == null
        ? null
        : serializers.serialize(
            object.checkOutTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SecurityOpsLegacyVisitorLogDtoStatusEnum),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'cleared';
    yield serializers.serialize(
      object.cleared,
      specifiedType: const FullType(bool),
    );
    if (object.idType != null) {
      yield r'id_type';
      yield serializers.serialize(
        object.idType,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.idNumber != null) {
      yield r'id_number';
      yield serializers.serialize(
        object.idNumber,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.visitorPhone != null) {
      yield r'visitor_phone';
      yield serializers.serialize(
        object.visitorPhone,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.visitorEmail != null) {
      yield r'visitor_email';
      yield serializers.serialize(
        object.visitorEmail,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsLegacyVisitorLogDto object, {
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
    required SecurityOpsLegacyVisitorLogDtoBuilder result,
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
        case r'visitor_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitorName = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'visiting':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.visiting = valueDes;
          break;
        case r'check_in_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.checkInTime = valueDes;
          break;
        case r'check_out_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.checkOutTime = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityOpsLegacyVisitorLogDtoStatusEnum,
                    ),
                  )
                  as SecurityOpsLegacyVisitorLogDtoStatusEnum;
          result.status = valueDes;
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
        case r'cleared':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.cleared = valueDes;
          break;
        case r'id_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.idType = valueDes;
          break;
        case r'id_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.idNumber = valueDes;
          break;
        case r'visitor_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.visitorPhone = valueDes;
          break;
        case r'visitor_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.visitorEmail = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsLegacyVisitorLogDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsLegacyVisitorLogDtoBuilder();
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

class SecurityOpsLegacyVisitorLogDtoStatusEnum extends EnumClass {
  /// Legacy status
  @BuiltValueEnumConst(wireName: r'checked_in')
  static const SecurityOpsLegacyVisitorLogDtoStatusEnum checkedIn =
      _$securityOpsLegacyVisitorLogDtoStatusEnum_checkedIn;

  /// Legacy status
  @BuiltValueEnumConst(wireName: r'checked_out')
  static const SecurityOpsLegacyVisitorLogDtoStatusEnum checkedOut =
      _$securityOpsLegacyVisitorLogDtoStatusEnum_checkedOut;

  static Serializer<SecurityOpsLegacyVisitorLogDtoStatusEnum> get serializer =>
      _$securityOpsLegacyVisitorLogDtoStatusEnumSerializer;

  const SecurityOpsLegacyVisitorLogDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SecurityOpsLegacyVisitorLogDtoStatusEnum> get values =>
      _$securityOpsLegacyVisitorLogDtoStatusEnumValues;
  static SecurityOpsLegacyVisitorLogDtoStatusEnum valueOf(String name) =>
      _$securityOpsLegacyVisitorLogDtoStatusEnumValueOf(name);
}
