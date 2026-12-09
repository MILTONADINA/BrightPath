//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_retrieval_access_response_dto.g.dart';

/// TranscriptRetrievalAccessResponseDto
///
/// Properties:
/// * [requestId]
/// * [access]
/// * [feeStatus]
@BuiltValue()
abstract class TranscriptRetrievalAccessResponseDto
    implements
        Built<
          TranscriptRetrievalAccessResponseDto,
          TranscriptRetrievalAccessResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'access')
  TranscriptRetrievalAccessResponseDtoAccessEnum get access;
  // enum accessEnum {  granted,  held,  };

  @BuiltValueField(wireName: r'fee_status')
  TranscriptRetrievalAccessResponseDtoFeeStatusEnum get feeStatus;
  // enum feeStatusEnum {  outstanding,  settled,  };

  TranscriptRetrievalAccessResponseDto._();

  factory TranscriptRetrievalAccessResponseDto([
    void updates(TranscriptRetrievalAccessResponseDtoBuilder b),
  ]) = _$TranscriptRetrievalAccessResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptRetrievalAccessResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRetrievalAccessResponseDto> get serializer =>
      _$TranscriptRetrievalAccessResponseDtoSerializer();
}

class _$TranscriptRetrievalAccessResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptRetrievalAccessResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptRetrievalAccessResponseDto,
    _$TranscriptRetrievalAccessResponseDto,
  ];

  @override
  final String wireName = r'TranscriptRetrievalAccessResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRetrievalAccessResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    yield r'access';
    yield serializers.serialize(
      object.access,
      specifiedType: const FullType(
        TranscriptRetrievalAccessResponseDtoAccessEnum,
      ),
    );
    yield r'fee_status';
    yield serializers.serialize(
      object.feeStatus,
      specifiedType: const FullType(
        TranscriptRetrievalAccessResponseDtoFeeStatusEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptRetrievalAccessResponseDto object, {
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
    required TranscriptRetrievalAccessResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
          break;
        case r'access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptRetrievalAccessResponseDtoAccessEnum,
                    ),
                  )
                  as TranscriptRetrievalAccessResponseDtoAccessEnum;
          result.access = valueDes;
          break;
        case r'fee_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptRetrievalAccessResponseDtoFeeStatusEnum,
                    ),
                  )
                  as TranscriptRetrievalAccessResponseDtoFeeStatusEnum;
          result.feeStatus = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptRetrievalAccessResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptRetrievalAccessResponseDtoBuilder();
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

class TranscriptRetrievalAccessResponseDtoAccessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'granted')
  static const TranscriptRetrievalAccessResponseDtoAccessEnum granted =
      _$transcriptRetrievalAccessResponseDtoAccessEnum_granted;
  @BuiltValueEnumConst(wireName: r'held')
  static const TranscriptRetrievalAccessResponseDtoAccessEnum held =
      _$transcriptRetrievalAccessResponseDtoAccessEnum_held;

  static Serializer<TranscriptRetrievalAccessResponseDtoAccessEnum>
  get serializer => _$transcriptRetrievalAccessResponseDtoAccessEnumSerializer;

  const TranscriptRetrievalAccessResponseDtoAccessEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptRetrievalAccessResponseDtoAccessEnum> get values =>
      _$transcriptRetrievalAccessResponseDtoAccessEnumValues;
  static TranscriptRetrievalAccessResponseDtoAccessEnum valueOf(String name) =>
      _$transcriptRetrievalAccessResponseDtoAccessEnumValueOf(name);
}

class TranscriptRetrievalAccessResponseDtoFeeStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'outstanding')
  static const TranscriptRetrievalAccessResponseDtoFeeStatusEnum outstanding =
      _$transcriptRetrievalAccessResponseDtoFeeStatusEnum_outstanding;
  @BuiltValueEnumConst(wireName: r'settled')
  static const TranscriptRetrievalAccessResponseDtoFeeStatusEnum settled =
      _$transcriptRetrievalAccessResponseDtoFeeStatusEnum_settled;

  static Serializer<TranscriptRetrievalAccessResponseDtoFeeStatusEnum>
  get serializer =>
      _$transcriptRetrievalAccessResponseDtoFeeStatusEnumSerializer;

  const TranscriptRetrievalAccessResponseDtoFeeStatusEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptRetrievalAccessResponseDtoFeeStatusEnum>
  get values => _$transcriptRetrievalAccessResponseDtoFeeStatusEnumValues;
  static TranscriptRetrievalAccessResponseDtoFeeStatusEnum valueOf(
    String name,
  ) => _$transcriptRetrievalAccessResponseDtoFeeStatusEnumValueOf(name);
}
