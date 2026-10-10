//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_appeal_response_dto.g.dart';

/// LibraryFineAppealResponseDto
///
/// Properties:
/// * [id]
/// * [fineId]
/// * [state]
/// * [late_] - Filed after the policy window under its late-appeal rule
/// * [disputedAmount] - Disputed amount preserved verbatim at filing
/// * [currency]
/// * [filedAt]
/// * [decision]
/// * [decisionReasoning]
/// * [decidedAt]
@BuiltValue()
abstract class LibraryFineAppealResponseDto
    implements
        Built<
          LibraryFineAppealResponseDto,
          LibraryFineAppealResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'fine_id')
  String get fineId;

  @BuiltValueField(wireName: r'state')
  LibraryFineAppealResponseDtoStateEnum get state;
  // enum stateEnum {  OPEN,  DECIDED,  };

  /// Filed after the policy window under its late-appeal rule
  @BuiltValueField(wireName: r'late')
  bool get late_;

  /// Disputed amount preserved verbatim at filing
  @BuiltValueField(wireName: r'disputed_amount')
  String get disputedAmount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'filed_at')
  DateTime get filedAt;

  @BuiltValueField(wireName: r'decision')
  LibraryFineAppealResponseDtoDecisionEnum? get decision;
  // enum decisionEnum {  UPHELD,  REVERSED,  };

  @BuiltValueField(wireName: r'decision_reasoning')
  String? get decisionReasoning;

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  LibraryFineAppealResponseDto._();

  factory LibraryFineAppealResponseDto([
    void updates(LibraryFineAppealResponseDtoBuilder b),
  ]) = _$LibraryFineAppealResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineAppealResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineAppealResponseDto> get serializer =>
      _$LibraryFineAppealResponseDtoSerializer();
}

class _$LibraryFineAppealResponseDtoSerializer
    implements PrimitiveSerializer<LibraryFineAppealResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineAppealResponseDto,
    _$LibraryFineAppealResponseDto,
  ];

  @override
  final String wireName = r'LibraryFineAppealResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineAppealResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'fine_id';
    yield serializers.serialize(
      object.fineId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LibraryFineAppealResponseDtoStateEnum),
    );
    yield r'late';
    yield serializers.serialize(
      object.late_,
      specifiedType: const FullType(bool),
    );
    yield r'disputed_amount';
    yield serializers.serialize(
      object.disputedAmount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'filed_at';
    yield serializers.serialize(
      object.filedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'decision';
    yield object.decision == null
        ? null
        : serializers.serialize(
            object.decision,
            specifiedType: const FullType.nullable(
              LibraryFineAppealResponseDtoDecisionEnum,
            ),
          );
    yield r'decision_reasoning';
    yield object.decisionReasoning == null
        ? null
        : serializers.serialize(
            object.decisionReasoning,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_at';
    yield object.decidedAt == null
        ? null
        : serializers.serialize(
            object.decidedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFineAppealResponseDto object, {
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
    required LibraryFineAppealResponseDtoBuilder result,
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
        case r'fine_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fineId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryFineAppealResponseDtoStateEnum,
                    ),
                  )
                  as LibraryFineAppealResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'late':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.late_ = valueDes;
          break;
        case r'disputed_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disputedAmount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'filed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.filedAt = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LibraryFineAppealResponseDtoDecisionEnum,
                    ),
                  )
                  as LibraryFineAppealResponseDtoDecisionEnum?;
          if (valueDes == null) continue;
          result.decision = valueDes;
          break;
        case r'decision_reasoning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionReasoning = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFineAppealResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineAppealResponseDtoBuilder();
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

class LibraryFineAppealResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const LibraryFineAppealResponseDtoStateEnum OPEN =
      _$libraryFineAppealResponseDtoStateEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'DECIDED')
  static const LibraryFineAppealResponseDtoStateEnum DECIDED =
      _$libraryFineAppealResponseDtoStateEnum_DECIDED;

  static Serializer<LibraryFineAppealResponseDtoStateEnum> get serializer =>
      _$libraryFineAppealResponseDtoStateEnumSerializer;

  const LibraryFineAppealResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<LibraryFineAppealResponseDtoStateEnum> get values =>
      _$libraryFineAppealResponseDtoStateEnumValues;
  static LibraryFineAppealResponseDtoStateEnum valueOf(String name) =>
      _$libraryFineAppealResponseDtoStateEnumValueOf(name);
}

class LibraryFineAppealResponseDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UPHELD')
  static const LibraryFineAppealResponseDtoDecisionEnum UPHELD =
      _$libraryFineAppealResponseDtoDecisionEnum_UPHELD;
  @BuiltValueEnumConst(wireName: r'REVERSED')
  static const LibraryFineAppealResponseDtoDecisionEnum REVERSED =
      _$libraryFineAppealResponseDtoDecisionEnum_REVERSED;

  static Serializer<LibraryFineAppealResponseDtoDecisionEnum> get serializer =>
      _$libraryFineAppealResponseDtoDecisionEnumSerializer;

  const LibraryFineAppealResponseDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<LibraryFineAppealResponseDtoDecisionEnum> get values =>
      _$libraryFineAppealResponseDtoDecisionEnumValues;
  static LibraryFineAppealResponseDtoDecisionEnum valueOf(String name) =>
      _$libraryFineAppealResponseDtoDecisionEnumValueOf(name);
}
