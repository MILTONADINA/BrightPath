//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_appeal_read_dto.g.dart';

/// LibraryFineAppealReadDto
///
/// Properties:
/// * [id]
/// * [fineId]
/// * [filedBy]
/// * [filedOn]
/// * [timely]
/// * [reason]
/// * [disputedAmount]
/// * [currency]
/// * [status]
/// * [decidedBy]
/// * [decidedOn]
/// * [decisionReason]
/// * [appealWindowEndsOn] - Assessment date plus the bound policy appeal window; null when the fine has no bound policy
/// * [policyVersion]
/// * [createdAt]
@BuiltValue()
abstract class LibraryFineAppealReadDto
    implements
        Built<LibraryFineAppealReadDto, LibraryFineAppealReadDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'fine_id')
  String get fineId;

  @BuiltValueField(wireName: r'filed_by')
  String get filedBy;

  @BuiltValueField(wireName: r'filed_on')
  Date get filedOn;

  @BuiltValueField(wireName: r'timely')
  bool get timely;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'disputed_amount')
  String get disputedAmount;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'status')
  LibraryFineAppealReadDtoStatusEnum get status;
  // enum statusEnum {  open,  upheld,  reversed,  };

  @BuiltValueField(wireName: r'decided_by')
  String? get decidedBy;

  @BuiltValueField(wireName: r'decided_on')
  Date? get decidedOn;

  @BuiltValueField(wireName: r'decision_reason')
  String? get decisionReason;

  /// Assessment date plus the bound policy appeal window; null when the fine has no bound policy
  @BuiltValueField(wireName: r'appeal_window_ends_on')
  Date? get appealWindowEndsOn;

  @BuiltValueField(wireName: r'policy_version')
  num? get policyVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LibraryFineAppealReadDto._();

  factory LibraryFineAppealReadDto([
    void updates(LibraryFineAppealReadDtoBuilder b),
  ]) = _$LibraryFineAppealReadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineAppealReadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineAppealReadDto> get serializer =>
      _$LibraryFineAppealReadDtoSerializer();
}

class _$LibraryFineAppealReadDtoSerializer
    implements PrimitiveSerializer<LibraryFineAppealReadDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineAppealReadDto,
    _$LibraryFineAppealReadDto,
  ];

  @override
  final String wireName = r'LibraryFineAppealReadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineAppealReadDto object, {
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
    yield r'filed_by';
    yield serializers.serialize(
      object.filedBy,
      specifiedType: const FullType(String),
    );
    yield r'filed_on';
    yield serializers.serialize(
      object.filedOn,
      specifiedType: const FullType(Date),
    );
    yield r'timely';
    yield serializers.serialize(
      object.timely,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'disputed_amount';
    yield serializers.serialize(
      object.disputedAmount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LibraryFineAppealReadDtoStatusEnum),
    );
    yield r'decided_by';
    yield object.decidedBy == null
        ? null
        : serializers.serialize(
            object.decidedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_on';
    yield object.decidedOn == null
        ? null
        : serializers.serialize(
            object.decidedOn,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'decision_reason';
    yield object.decisionReason == null
        ? null
        : serializers.serialize(
            object.decisionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_window_ends_on';
    yield object.appealWindowEndsOn == null
        ? null
        : serializers.serialize(
            object.appealWindowEndsOn,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFineAppealReadDto object, {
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
    required LibraryFineAppealReadDtoBuilder result,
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
        case r'filed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.filedBy = valueDes;
          break;
        case r'filed_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.filedOn = valueDes;
          break;
        case r'timely':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.timely = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryFineAppealReadDtoStatusEnum,
                    ),
                  )
                  as LibraryFineAppealReadDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decidedBy = valueDes;
          break;
        case r'decided_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.decidedOn = valueDes;
          break;
        case r'decision_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionReason = valueDes;
          break;
        case r'appeal_window_ends_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.appealWindowEndsOn = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFineAppealReadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineAppealReadDtoBuilder();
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

class LibraryFineAppealReadDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const LibraryFineAppealReadDtoStatusEnum open =
      _$libraryFineAppealReadDtoStatusEnum_open;
  @BuiltValueEnumConst(wireName: r'upheld')
  static const LibraryFineAppealReadDtoStatusEnum upheld =
      _$libraryFineAppealReadDtoStatusEnum_upheld;
  @BuiltValueEnumConst(wireName: r'reversed')
  static const LibraryFineAppealReadDtoStatusEnum reversed =
      _$libraryFineAppealReadDtoStatusEnum_reversed;

  static Serializer<LibraryFineAppealReadDtoStatusEnum> get serializer =>
      _$libraryFineAppealReadDtoStatusEnumSerializer;

  const LibraryFineAppealReadDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LibraryFineAppealReadDtoStatusEnum> get values =>
      _$libraryFineAppealReadDtoStatusEnumValues;
  static LibraryFineAppealReadDtoStatusEnum valueOf(String name) =>
      _$libraryFineAppealReadDtoStatusEnumValueOf(name);
}
