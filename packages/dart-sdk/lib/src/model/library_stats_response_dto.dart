//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_stats_response_dto.g.dart';

/// LibraryStatsResponseDto
///
/// Properties:
/// * [totalTitles]
/// * [totalBooks]
/// * [totalBorrowed]
/// * [overdueBorrowings]
/// * [pendingFinesCount]
/// * [pendingFinesAmount] - Exact total of pending fines; never a JSON number
/// * [availableBooks]
/// * [issuedBooks]
/// * [activeIssues]
/// * [overdueBooks]
/// * [totalTransactions]
/// * [uniqueBorrowers]
/// * [circulationRate]
@BuiltValue()
abstract class LibraryStatsResponseDto
    implements Built<LibraryStatsResponseDto, LibraryStatsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'totalTitles')
  num get totalTitles;

  @BuiltValueField(wireName: r'totalBooks')
  num get totalBooks;

  @BuiltValueField(wireName: r'totalBorrowed')
  num get totalBorrowed;

  @BuiltValueField(wireName: r'overdueBorrowings')
  num get overdueBorrowings;

  @BuiltValueField(wireName: r'pendingFinesCount')
  num get pendingFinesCount;

  /// Exact total of pending fines; never a JSON number
  @BuiltValueField(wireName: r'pendingFinesAmount')
  String get pendingFinesAmount;

  @BuiltValueField(wireName: r'availableBooks')
  num get availableBooks;

  @BuiltValueField(wireName: r'issuedBooks')
  num get issuedBooks;

  @BuiltValueField(wireName: r'activeIssues')
  num get activeIssues;

  @BuiltValueField(wireName: r'overdueBooks')
  num get overdueBooks;

  @BuiltValueField(wireName: r'totalTransactions')
  num get totalTransactions;

  @BuiltValueField(wireName: r'uniqueBorrowers')
  num get uniqueBorrowers;

  @BuiltValueField(wireName: r'circulationRate')
  String get circulationRate;

  LibraryStatsResponseDto._();

  factory LibraryStatsResponseDto([
    void updates(LibraryStatsResponseDtoBuilder b),
  ]) = _$LibraryStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryStatsResponseDto> get serializer =>
      _$LibraryStatsResponseDtoSerializer();
}

class _$LibraryStatsResponseDtoSerializer
    implements PrimitiveSerializer<LibraryStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryStatsResponseDto,
    _$LibraryStatsResponseDto,
  ];

  @override
  final String wireName = r'LibraryStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalTitles';
    yield serializers.serialize(
      object.totalTitles,
      specifiedType: const FullType(num),
    );
    yield r'totalBooks';
    yield serializers.serialize(
      object.totalBooks,
      specifiedType: const FullType(num),
    );
    yield r'totalBorrowed';
    yield serializers.serialize(
      object.totalBorrowed,
      specifiedType: const FullType(num),
    );
    yield r'overdueBorrowings';
    yield serializers.serialize(
      object.overdueBorrowings,
      specifiedType: const FullType(num),
    );
    yield r'pendingFinesCount';
    yield serializers.serialize(
      object.pendingFinesCount,
      specifiedType: const FullType(num),
    );
    yield r'pendingFinesAmount';
    yield serializers.serialize(
      object.pendingFinesAmount,
      specifiedType: const FullType(String),
    );
    yield r'availableBooks';
    yield serializers.serialize(
      object.availableBooks,
      specifiedType: const FullType(num),
    );
    yield r'issuedBooks';
    yield serializers.serialize(
      object.issuedBooks,
      specifiedType: const FullType(num),
    );
    yield r'activeIssues';
    yield serializers.serialize(
      object.activeIssues,
      specifiedType: const FullType(num),
    );
    yield r'overdueBooks';
    yield serializers.serialize(
      object.overdueBooks,
      specifiedType: const FullType(num),
    );
    yield r'totalTransactions';
    yield serializers.serialize(
      object.totalTransactions,
      specifiedType: const FullType(num),
    );
    yield r'uniqueBorrowers';
    yield serializers.serialize(
      object.uniqueBorrowers,
      specifiedType: const FullType(num),
    );
    yield r'circulationRate';
    yield serializers.serialize(
      object.circulationRate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryStatsResponseDto object, {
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
    required LibraryStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalTitles':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalTitles = valueDes;
          break;
        case r'totalBooks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalBooks = valueDes;
          break;
        case r'totalBorrowed':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalBorrowed = valueDes;
          break;
        case r'overdueBorrowings':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.overdueBorrowings = valueDes;
          break;
        case r'pendingFinesCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.pendingFinesCount = valueDes;
          break;
        case r'pendingFinesAmount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.pendingFinesAmount = valueDes;
          break;
        case r'availableBooks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.availableBooks = valueDes;
          break;
        case r'issuedBooks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.issuedBooks = valueDes;
          break;
        case r'activeIssues':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.activeIssues = valueDes;
          break;
        case r'overdueBooks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.overdueBooks = valueDes;
          break;
        case r'totalTransactions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalTransactions = valueDes;
          break;
        case r'uniqueBorrowers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.uniqueBorrowers = valueDes;
          break;
        case r'circulationRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.circulationRate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryStatsResponseDtoBuilder();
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
