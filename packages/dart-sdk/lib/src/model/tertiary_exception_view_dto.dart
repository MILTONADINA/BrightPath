//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_exception_view_dto.g.dart';

/// TertiaryExceptionViewDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [examRef]
/// * [examVersion]
/// * [ruleId]
/// * [state]
/// * [requestedBy]
/// * [approvedBy]
/// * [expiresAt]
/// * [decidedAt]
/// * [supersedesId]
@BuiltValue()
abstract class TertiaryExceptionViewDto
    implements
        Built<TertiaryExceptionViewDto, TertiaryExceptionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'exam_ref')
  String get examRef;

  @BuiltValueField(wireName: r'exam_version')
  num get examVersion;

  @BuiltValueField(wireName: r'rule_id')
  String get ruleId;

  @BuiltValueField(wireName: r'state')
  TertiaryExceptionViewDtoStateEnum get state;
  // enum stateEnum {  REQUESTED,  APPROVED,  REJECTED,  };

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryExceptionViewDto._();

  factory TertiaryExceptionViewDto([
    void updates(TertiaryExceptionViewDtoBuilder b),
  ]) = _$TertiaryExceptionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryExceptionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryExceptionViewDto> get serializer =>
      _$TertiaryExceptionViewDtoSerializer();
}

class _$TertiaryExceptionViewDtoSerializer
    implements PrimitiveSerializer<TertiaryExceptionViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryExceptionViewDto,
    _$TertiaryExceptionViewDto,
  ];

  @override
  final String wireName = r'TertiaryExceptionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryExceptionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'exam_ref';
    yield serializers.serialize(
      object.examRef,
      specifiedType: const FullType(String),
    );
    yield r'exam_version';
    yield serializers.serialize(
      object.examVersion,
      specifiedType: const FullType(num),
    );
    yield r'rule_id';
    yield serializers.serialize(
      object.ruleId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryExceptionViewDtoStateEnum),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'decided_at';
    yield object.decidedAt == null
        ? null
        : serializers.serialize(
            object.decidedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryExceptionViewDto object, {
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
    required TertiaryExceptionViewDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'exam_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examRef = valueDes;
          break;
        case r'exam_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.examVersion = valueDes;
          break;
        case r'rule_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryExceptionViewDtoStateEnum,
                    ),
                  )
                  as TertiaryExceptionViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryExceptionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryExceptionViewDtoBuilder();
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

class TertiaryExceptionViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REQUESTED')
  static const TertiaryExceptionViewDtoStateEnum REQUESTED =
      _$tertiaryExceptionViewDtoStateEnum_REQUESTED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TertiaryExceptionViewDtoStateEnum APPROVED =
      _$tertiaryExceptionViewDtoStateEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const TertiaryExceptionViewDtoStateEnum REJECTED =
      _$tertiaryExceptionViewDtoStateEnum_REJECTED;

  static Serializer<TertiaryExceptionViewDtoStateEnum> get serializer =>
      _$tertiaryExceptionViewDtoStateEnumSerializer;

  const TertiaryExceptionViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryExceptionViewDtoStateEnum> get values =>
      _$tertiaryExceptionViewDtoStateEnumValues;
  static TertiaryExceptionViewDtoStateEnum valueOf(String name) =>
      _$tertiaryExceptionViewDtoStateEnumValueOf(name);
}
