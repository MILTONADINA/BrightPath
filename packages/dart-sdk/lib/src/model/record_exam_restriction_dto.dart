//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_exam_restriction_dto.g.dart';

/// RecordExamRestrictionDto
///
/// Properties:
/// * [scope] - Least-impact scope; only the exam sitting is restricted
/// * [noticeText] - Notice given to the learner
/// * [approvalRef] - Reference of the separate service-restriction approval
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordExamRestrictionDto
    implements
        Built<RecordExamRestrictionDto, RecordExamRestrictionDtoBuilder> {
  /// Least-impact scope; only the exam sitting is restricted
  @BuiltValueField(wireName: r'scope')
  RecordExamRestrictionDtoScopeEnum get scope;
  // enum scopeEnum {  exam_sitting_only,  };

  /// Notice given to the learner
  @BuiltValueField(wireName: r'notice_text')
  String get noticeText;

  /// Reference of the separate service-restriction approval
  @BuiltValueField(wireName: r'approval_ref')
  String get approvalRef;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordExamRestrictionDto._();

  factory RecordExamRestrictionDto([
    void updates(RecordExamRestrictionDtoBuilder b),
  ]) = _$RecordExamRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordExamRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordExamRestrictionDto> get serializer =>
      _$RecordExamRestrictionDtoSerializer();
}

class _$RecordExamRestrictionDtoSerializer
    implements PrimitiveSerializer<RecordExamRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    RecordExamRestrictionDto,
    _$RecordExamRestrictionDto,
  ];

  @override
  final String wireName = r'RecordExamRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordExamRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(RecordExamRestrictionDtoScopeEnum),
    );
    yield r'notice_text';
    yield serializers.serialize(
      object.noticeText,
      specifiedType: const FullType(String),
    );
    yield r'approval_ref';
    yield serializers.serialize(
      object.approvalRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordExamRestrictionDto object, {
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
    required RecordExamRestrictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordExamRestrictionDtoScopeEnum,
                    ),
                  )
                  as RecordExamRestrictionDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'notice_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeText = valueDes;
          break;
        case r'approval_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvalRef = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordExamRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordExamRestrictionDtoBuilder();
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

class RecordExamRestrictionDtoScopeEnum extends EnumClass {
  /// Least-impact scope; only the exam sitting is restricted
  @BuiltValueEnumConst(wireName: r'exam_sitting_only')
  static const RecordExamRestrictionDtoScopeEnum examSittingOnly =
      _$recordExamRestrictionDtoScopeEnum_examSittingOnly;

  static Serializer<RecordExamRestrictionDtoScopeEnum> get serializer =>
      _$recordExamRestrictionDtoScopeEnumSerializer;

  const RecordExamRestrictionDtoScopeEnum._(String name) : super(name);

  static BuiltSet<RecordExamRestrictionDtoScopeEnum> get values =>
      _$recordExamRestrictionDtoScopeEnumValues;
  static RecordExamRestrictionDtoScopeEnum valueOf(String name) =>
      _$recordExamRestrictionDtoScopeEnumValueOf(name);
}
