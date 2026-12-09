//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_witness_statement_item_dto.g.dart';

/// ConductWitnessStatementItemDto
///
/// Properties:
/// * [hearingId]
/// * [hearingDate] - School-local hearing day (YYYY-MM-DD)
/// * [statements] - Witness statements recorded on the hearing
@BuiltValue()
abstract class ConductWitnessStatementItemDto
    implements
        Built<
          ConductWitnessStatementItemDto,
          ConductWitnessStatementItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'hearing_id')
  String get hearingId;

  /// School-local hearing day (YYYY-MM-DD)
  @BuiltValueField(wireName: r'hearing_date')
  String get hearingDate;

  /// Witness statements recorded on the hearing
  @BuiltValueField(wireName: r'statements')
  BuiltMap<String, JsonObject?>? get statements;

  ConductWitnessStatementItemDto._();

  factory ConductWitnessStatementItemDto([
    void updates(ConductWitnessStatementItemDtoBuilder b),
  ]) = _$ConductWitnessStatementItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductWitnessStatementItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductWitnessStatementItemDto> get serializer =>
      _$ConductWitnessStatementItemDtoSerializer();
}

class _$ConductWitnessStatementItemDtoSerializer
    implements PrimitiveSerializer<ConductWitnessStatementItemDto> {
  @override
  final Iterable<Type> types = const [
    ConductWitnessStatementItemDto,
    _$ConductWitnessStatementItemDto,
  ];

  @override
  final String wireName = r'ConductWitnessStatementItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductWitnessStatementItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'hearing_id';
    yield serializers.serialize(
      object.hearingId,
      specifiedType: const FullType(String),
    );
    yield r'hearing_date';
    yield serializers.serialize(
      object.hearingDate,
      specifiedType: const FullType(String),
    );
    yield r'statements';
    yield object.statements == null
        ? null
        : serializers.serialize(
            object.statements,
            specifiedType: const FullType.nullable(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductWitnessStatementItemDto object, {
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
    required ConductWitnessStatementItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hearing_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingId = valueDes;
          break;
        case r'hearing_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingDate = valueDes;
          break;
        case r'statements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.statements.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductWitnessStatementItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductWitnessStatementItemDtoBuilder();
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
