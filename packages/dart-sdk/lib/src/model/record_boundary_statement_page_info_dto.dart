//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_page_info_dto.g.dart';

/// RecordBoundaryStatementPageInfoDto
///
/// Properties:
/// * [kind]
/// * [limit]
/// * [returned]
/// * [cohortRowCount]
/// * [nextCursor]
@BuiltValue()
abstract class RecordBoundaryStatementPageInfoDto
    implements
        Built<
          RecordBoundaryStatementPageInfoDto,
          RecordBoundaryStatementPageInfoDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  RecordBoundaryStatementPageInfoDtoKindEnum get kind;
  // enum kindEnum {  invoices,  payments,  };

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'returned')
  int get returned;

  @BuiltValueField(wireName: r'cohortRowCount')
  int get cohortRowCount;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  RecordBoundaryStatementPageInfoDto._();

  factory RecordBoundaryStatementPageInfoDto([
    void updates(RecordBoundaryStatementPageInfoDtoBuilder b),
  ]) = _$RecordBoundaryStatementPageInfoDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStatementPageInfoDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementPageInfoDto> get serializer =>
      _$RecordBoundaryStatementPageInfoDtoSerializer();
}

class _$RecordBoundaryStatementPageInfoDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStatementPageInfoDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementPageInfoDto,
    _$RecordBoundaryStatementPageInfoDto,
  ];

  @override
  final String wireName = r'RecordBoundaryStatementPageInfoDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementPageInfoDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordBoundaryStatementPageInfoDtoKindEnum),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'returned';
    yield serializers.serialize(
      object.returned,
      specifiedType: const FullType(int),
    );
    yield r'cohortRowCount';
    yield serializers.serialize(
      object.cohortRowCount,
      specifiedType: const FullType(int),
    );
    yield r'nextCursor';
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
    RecordBoundaryStatementPageInfoDto object, {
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
    required RecordBoundaryStatementPageInfoDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryStatementPageInfoDtoKindEnum,
                    ),
                  )
                  as RecordBoundaryStatementPageInfoDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.limit = valueDes;
          break;
        case r'returned':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.returned = valueDes;
          break;
        case r'cohortRowCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.cohortRowCount = valueDes;
          break;
        case r'nextCursor':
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
  RecordBoundaryStatementPageInfoDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStatementPageInfoDtoBuilder();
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

class RecordBoundaryStatementPageInfoDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'invoices')
  static const RecordBoundaryStatementPageInfoDtoKindEnum invoices =
      _$recordBoundaryStatementPageInfoDtoKindEnum_invoices;
  @BuiltValueEnumConst(wireName: r'payments')
  static const RecordBoundaryStatementPageInfoDtoKindEnum payments =
      _$recordBoundaryStatementPageInfoDtoKindEnum_payments;

  static Serializer<RecordBoundaryStatementPageInfoDtoKindEnum>
  get serializer => _$recordBoundaryStatementPageInfoDtoKindEnumSerializer;

  const RecordBoundaryStatementPageInfoDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryStatementPageInfoDtoKindEnum> get values =>
      _$recordBoundaryStatementPageInfoDtoKindEnumValues;
  static RecordBoundaryStatementPageInfoDtoKindEnum valueOf(String name) =>
      _$recordBoundaryStatementPageInfoDtoKindEnumValueOf(name);
}
