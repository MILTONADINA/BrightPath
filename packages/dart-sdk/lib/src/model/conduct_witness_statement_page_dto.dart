//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_witness_statement_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_witness_statement_page_dto.g.dart';

/// ConductWitnessStatementPageDto
///
/// Properties:
/// * [caseId]
/// * [incidentWitnesses] - Witness note recorded at intake (legacy free text)
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ConductWitnessStatementPageDto
    implements
        Built<
          ConductWitnessStatementPageDto,
          ConductWitnessStatementPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  /// Witness note recorded at intake (legacy free text)
  @BuiltValueField(wireName: r'incident_witnesses')
  String? get incidentWitnesses;

  @BuiltValueField(wireName: r'items')
  BuiltList<ConductWitnessStatementItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ConductWitnessStatementPageDto._();

  factory ConductWitnessStatementPageDto([
    void updates(ConductWitnessStatementPageDtoBuilder b),
  ]) = _$ConductWitnessStatementPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductWitnessStatementPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductWitnessStatementPageDto> get serializer =>
      _$ConductWitnessStatementPageDtoSerializer();
}

class _$ConductWitnessStatementPageDtoSerializer
    implements PrimitiveSerializer<ConductWitnessStatementPageDto> {
  @override
  final Iterable<Type> types = const [
    ConductWitnessStatementPageDto,
    _$ConductWitnessStatementPageDto,
  ];

  @override
  final String wireName = r'ConductWitnessStatementPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductWitnessStatementPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'incident_witnesses';
    yield object.incidentWitnesses == null
        ? null
        : serializers.serialize(
            object.incidentWitnesses,
            specifiedType: const FullType.nullable(String),
          );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(ConductWitnessStatementItemDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductWitnessStatementPageDto object, {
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
    required ConductWitnessStatementPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'incident_witnesses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.incidentWitnesses = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductWitnessStatementItemDto),
                    ]),
                  )
                  as BuiltList<ConductWitnessStatementItemDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductWitnessStatementPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductWitnessStatementPageDtoBuilder();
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
