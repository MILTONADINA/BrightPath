//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gpa_projection_response_dto.g.dart';

/// GpaProjectionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [intentId]
/// * [ruleVersionNo]
/// * [createdBy]
/// * [createdAt]
/// * [versionNo]
/// * [contentAddress]
/// * [sourceCount]
/// * [gpa] - Decimal serialized as a JSON string.
/// * [totalCredits] - Decimal serialized as a JSON string.
/// * [totalGradePoints] - Decimal serialized as a JSON string.
/// * [supersedes]
@BuiltValue()
abstract class GpaProjectionResponseDto
    implements
        Built<GpaProjectionResponseDto, GpaProjectionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'rule_version_no')
  num get ruleVersionNo;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'content_address')
  String get contentAddress;

  @BuiltValueField(wireName: r'source_count')
  num get sourceCount;

  /// Decimal serialized as a JSON string.
  @BuiltValueField(wireName: r'gpa')
  String get gpa;

  /// Decimal serialized as a JSON string.
  @BuiltValueField(wireName: r'total_credits')
  String get totalCredits;

  /// Decimal serialized as a JSON string.
  @BuiltValueField(wireName: r'total_grade_points')
  String get totalGradePoints;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  GpaProjectionResponseDto._();

  factory GpaProjectionResponseDto([
    void updates(GpaProjectionResponseDtoBuilder b),
  ]) = _$GpaProjectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GpaProjectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GpaProjectionResponseDto> get serializer =>
      _$GpaProjectionResponseDtoSerializer();
}

class _$GpaProjectionResponseDtoSerializer
    implements PrimitiveSerializer<GpaProjectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    GpaProjectionResponseDto,
    _$GpaProjectionResponseDto,
  ];

  @override
  final String wireName = r'GpaProjectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GpaProjectionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_no';
    yield serializers.serialize(
      object.ruleVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'content_address';
    yield serializers.serialize(
      object.contentAddress,
      specifiedType: const FullType(String),
    );
    yield r'source_count';
    yield serializers.serialize(
      object.sourceCount,
      specifiedType: const FullType(num),
    );
    yield r'gpa';
    yield serializers.serialize(
      object.gpa,
      specifiedType: const FullType(String),
    );
    yield r'total_credits';
    yield serializers.serialize(
      object.totalCredits,
      specifiedType: const FullType(String),
    );
    yield r'total_grade_points';
    yield serializers.serialize(
      object.totalGradePoints,
      specifiedType: const FullType(String),
    );
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    GpaProjectionResponseDto object, {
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
    required GpaProjectionResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'rule_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ruleVersionNo = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'content_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentAddress = valueDes;
          break;
        case r'source_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sourceCount = valueDes;
          break;
        case r'gpa':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gpa = valueDes;
          break;
        case r'total_credits':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalCredits = valueDes;
          break;
        case r'total_grade_points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalGradePoints = valueDes;
          break;
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GpaProjectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GpaProjectionResponseDtoBuilder();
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
