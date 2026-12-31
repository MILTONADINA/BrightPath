//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_handover_authority_dto.g.dart';

/// IssueHandoverAuthorityDto
///
/// Properties:
/// * [intentId]
/// * [studentId]
/// * [recipientRef] - The reference the scanner presents for this recipient
/// * [validFrom]
/// * [validTo]
/// * [verificationRef] - Where the school's check of the recipient is recorded
/// * [reason]
@BuiltValue()
abstract class IssueHandoverAuthorityDto
    implements
        Built<IssueHandoverAuthorityDto, IssueHandoverAuthorityDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// The reference the scanner presents for this recipient
  @BuiltValueField(wireName: r'recipient_ref')
  String get recipientRef;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  /// Where the school's check of the recipient is recorded
  @BuiltValueField(wireName: r'verification_ref')
  String get verificationRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  IssueHandoverAuthorityDto._();

  factory IssueHandoverAuthorityDto(
          [void updates(IssueHandoverAuthorityDtoBuilder b)]) =
      _$IssueHandoverAuthorityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueHandoverAuthorityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueHandoverAuthorityDto> get serializer =>
      _$IssueHandoverAuthorityDtoSerializer();
}

class _$IssueHandoverAuthorityDtoSerializer
    implements PrimitiveSerializer<IssueHandoverAuthorityDto> {
  @override
  final Iterable<Type> types = const [
    IssueHandoverAuthorityDto,
    _$IssueHandoverAuthorityDto
  ];

  @override
  final String wireName = r'IssueHandoverAuthorityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueHandoverAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_ref';
    yield serializers.serialize(
      object.recipientRef,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield serializers.serialize(
      object.validTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'verification_ref';
    yield serializers.serialize(
      object.verificationRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueHandoverAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required IssueHandoverAuthorityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'recipient_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recipientRef = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validTo = valueDes;
          break;
        case r'verification_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.verificationRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  IssueHandoverAuthorityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueHandoverAuthorityDtoBuilder();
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
