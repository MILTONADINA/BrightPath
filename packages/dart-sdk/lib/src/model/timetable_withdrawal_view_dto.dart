//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_withdrawal_view_dto.g.dart';

/// TimetableWithdrawalViewDto
///
/// Properties:
/// * [factId]
/// * [versionId]
/// * [kind]
/// * [effectiveAt]
/// * [noticeMessage]
/// * [reason]
/// * [applied] - Whether the version is withdrawn as of this answer
/// * [draftRetained] - Whether the draft that produced the version still exists
@BuiltValue()
abstract class TimetableWithdrawalViewDto
    implements
        Built<TimetableWithdrawalViewDto, TimetableWithdrawalViewDtoBuilder> {
  @BuiltValueField(wireName: r'fact_id')
  String get factId;

  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'kind')
  TimetableWithdrawalViewDtoKindEnum get kind;
  // enum kindEnum {  withdraw,  };

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'notice_message')
  String? get noticeMessage;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Whether the version is withdrawn as of this answer
  @BuiltValueField(wireName: r'applied')
  bool get applied;

  /// Whether the draft that produced the version still exists
  @BuiltValueField(wireName: r'draft_retained')
  bool get draftRetained;

  TimetableWithdrawalViewDto._();

  factory TimetableWithdrawalViewDto([
    void updates(TimetableWithdrawalViewDtoBuilder b),
  ]) = _$TimetableWithdrawalViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableWithdrawalViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableWithdrawalViewDto> get serializer =>
      _$TimetableWithdrawalViewDtoSerializer();
}

class _$TimetableWithdrawalViewDtoSerializer
    implements PrimitiveSerializer<TimetableWithdrawalViewDto> {
  @override
  final Iterable<Type> types = const [
    TimetableWithdrawalViewDto,
    _$TimetableWithdrawalViewDto,
  ];

  @override
  final String wireName = r'TimetableWithdrawalViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableWithdrawalViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fact_id';
    yield serializers.serialize(
      object.factId,
      specifiedType: const FullType(String),
    );
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TimetableWithdrawalViewDtoKindEnum),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'notice_message';
    yield object.noticeMessage == null
        ? null
        : serializers.serialize(
            object.noticeMessage,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'applied';
    yield serializers.serialize(
      object.applied,
      specifiedType: const FullType(bool),
    );
    yield r'draft_retained';
    yield serializers.serialize(
      object.draftRetained,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableWithdrawalViewDto object, {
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
    required TimetableWithdrawalViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fact_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factId = valueDes;
          break;
        case r'version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.versionId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableWithdrawalViewDtoKindEnum,
                    ),
                  )
                  as TimetableWithdrawalViewDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'notice_message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.noticeMessage = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'applied':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.applied = valueDes;
          break;
        case r'draft_retained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.draftRetained = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableWithdrawalViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableWithdrawalViewDtoBuilder();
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

class TimetableWithdrawalViewDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const TimetableWithdrawalViewDtoKindEnum withdraw =
      _$timetableWithdrawalViewDtoKindEnum_withdraw;

  static Serializer<TimetableWithdrawalViewDtoKindEnum> get serializer =>
      _$timetableWithdrawalViewDtoKindEnumSerializer;

  const TimetableWithdrawalViewDtoKindEnum._(String name) : super(name);

  static BuiltSet<TimetableWithdrawalViewDtoKindEnum> get values =>
      _$timetableWithdrawalViewDtoKindEnumValues;
  static TimetableWithdrawalViewDtoKindEnum valueOf(String name) =>
      _$timetableWithdrawalViewDtoKindEnumValueOf(name);
}
