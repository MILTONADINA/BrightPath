//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_lateness_view_dto.g.dart';

/// LmsAssignmentLatenessViewDto
///
/// Properties:
/// * [id]
/// * [receiptId]
/// * [policyVersion]
/// * [deadlineInstant]
/// * [extensionVersion]
/// * [isLate]
/// * [lateBySeconds]
/// * [derivedAt]
@BuiltValue()
abstract class LmsAssignmentLatenessViewDto
    implements
        Built<
          LmsAssignmentLatenessViewDto,
          LmsAssignmentLatenessViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  @BuiltValueField(wireName: r'deadline_instant')
  DateTime get deadlineInstant;

  @BuiltValueField(wireName: r'extension_version')
  num get extensionVersion;

  @BuiltValueField(wireName: r'is_late')
  bool get isLate;

  @BuiltValueField(wireName: r'late_by_seconds')
  num get lateBySeconds;

  @BuiltValueField(wireName: r'derived_at')
  DateTime get derivedAt;

  LmsAssignmentLatenessViewDto._();

  factory LmsAssignmentLatenessViewDto([
    void updates(LmsAssignmentLatenessViewDtoBuilder b),
  ]) = _$LmsAssignmentLatenessViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentLatenessViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentLatenessViewDto> get serializer =>
      _$LmsAssignmentLatenessViewDtoSerializer();
}

class _$LmsAssignmentLatenessViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentLatenessViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentLatenessViewDto,
    _$LmsAssignmentLatenessViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentLatenessViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentLatenessViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'deadline_instant';
    yield serializers.serialize(
      object.deadlineInstant,
      specifiedType: const FullType(DateTime),
    );
    yield r'extension_version';
    yield serializers.serialize(
      object.extensionVersion,
      specifiedType: const FullType(num),
    );
    yield r'is_late';
    yield serializers.serialize(
      object.isLate,
      specifiedType: const FullType(bool),
    );
    yield r'late_by_seconds';
    yield serializers.serialize(
      object.lateBySeconds,
      specifiedType: const FullType(num),
    );
    yield r'derived_at';
    yield serializers.serialize(
      object.derivedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentLatenessViewDto object, {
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
    required LmsAssignmentLatenessViewDtoBuilder result,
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
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'deadline_instant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.deadlineInstant = valueDes;
          break;
        case r'extension_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.extensionVersion = valueDes;
          break;
        case r'is_late':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isLate = valueDes;
          break;
        case r'late_by_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lateBySeconds = valueDes;
          break;
        case r'derived_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.derivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentLatenessViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentLatenessViewDtoBuilder();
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
